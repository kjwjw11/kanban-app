import { STATUSES, type Card, type KanbanState, type Status } from './types';

export function selectColumnCards(state: KanbanState, boardId: string, status: Status): Card[] {
  return state.cards
    .filter((card) => card.boardId === boardId && card.status === status)
    .sort((a, b) => a.order - b.order);
}

export function selectCounts(state: KanbanState, boardId: string): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<
    Status,
    number
  >;
  for (const card of state.cards) {
    if (card.boardId === boardId) counts[card.status] += 1;
  }
  return counts;
}

export function selectCard(state: KanbanState, cardId: string): Card | undefined {
  return state.cards.find((card) => card.id === cardId);
}

export function selectActiveBoard(state: KanbanState) {
  return state.boards.find((board) => board.id === state.activeBoardId);
}
