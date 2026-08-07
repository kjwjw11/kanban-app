import { selectColumnCards } from './selectors';
import type { Card, KanbanState, Status } from './types';

export interface DropTarget {
  status: Status;
  /** 드래그 중인 카드를 제외한 대상 컬럼 목록에서의 삽입 인덱스 */
  index: number;
}

export interface Move {
  cardId: string;
  from: { status: Status; index: number };
  to: DropTarget;
}

function clamp(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Math.trunc(value), max));
}

/** 제자리 드롭이면 null을 반환한다 → 호출부는 dispatch도 save도 하지 않는다 (FR-22) */
export function resolveDrop(
  state: KanbanState,
  boardId: string,
  cardId: string,
  target: DropTarget,
): Move | null {
  const card = state.cards.find((item) => item.id === cardId);
  if (!card || card.boardId !== boardId) return null;

  const sourceColumn = selectColumnCards(state, boardId, card.status);
  const fromIndex = sourceColumn.findIndex((item) => item.id === cardId);
  if (fromIndex === -1) return null;

  const sameColumn = card.status === target.status;
  const maxIndex = sameColumn
    ? sourceColumn.length - 1
    : selectColumnCards(state, boardId, target.status).length;
  const toIndex = clamp(target.index, maxIndex);

  if (sameColumn && toIndex === fromIndex) return null;

  return {
    cardId,
    from: { status: card.status, index: fromIndex },
    to: { status: target.status, index: toIndex },
  };
}

/** 영향받는 컬럼(최대 2개)의 order를 0..n-1로 재번호한다 (FR-20, FR-21) */
export function applyMove(state: KanbanState, move: Move): KanbanState {
  const card = state.cards.find((item) => item.id === move.cardId);
  if (!card) return state;

  const boardId = card.boardId;
  const sameColumn = move.from.status === move.to.status;
  const movedCard: Card = {
    ...card,
    status: move.to.status,
    updatedAt: new Date().toISOString(),
  };

  const sourceRemainder = selectColumnCards(state, boardId, move.from.status).filter(
    (item) => item.id !== card.id,
  );
  const destinationBase = sameColumn
    ? sourceRemainder
    : selectColumnCards(state, boardId, move.to.status);

  const index = clamp(move.to.index, destinationBase.length);
  const destination = [
    ...destinationBase.slice(0, index),
    movedCard,
    ...destinationBase.slice(index),
  ];

  const renumbered = new Map<string, Card>();
  const renumber = (list: Card[]) => {
    list.forEach((item, position) => {
      renumbered.set(item.id, item.order === position ? item : { ...item, order: position });
    });
  };

  if (!sameColumn) renumber(sourceRemainder);
  renumber(destination);

  return {
    ...state,
    cards: state.cards.map((item) => renumbered.get(item.id) ?? item),
  };
}
