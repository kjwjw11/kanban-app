import { canDeleteBoard, createBoard, renameBoard } from './boards';
import { createCard, updateCard } from './cards';
import { applyMove, type Move } from './move';
import { selectColumnCards } from './selectors';
import { SCHEMA_VERSION, type Card, type CardInput, type KanbanState, type Status } from './types';

export type Action =
  | { type: 'HYDRATE'; state: KanbanState }
  | { type: 'CARD_CREATE'; boardId: string; status: Status; input: CardInput }
  | { type: 'CARD_UPDATE'; cardId: string; input: CardInput }
  | { type: 'CARD_DELETE'; cardId: string }
  | { type: 'CARD_MOVE'; move: Move }
  | { type: 'BOARD_CREATE'; name: string }
  | { type: 'BOARD_RENAME'; boardId: string; name: string }
  | { type: 'BOARD_DELETE'; boardId: string }
  | { type: 'BOARD_SELECT'; boardId: string }
  | { type: 'RESET' };

export const DEFAULT_BOARD_NAME = '내 보드';

export function createInitialState(): KanbanState {
  const board = createBoard(DEFAULT_BOARD_NAME);
  return {
    schemaVersion: SCHEMA_VERSION,
    boards: [board],
    cards: [],
    activeBoardId: board.id,
  };
}

function renumberColumn(cards: Card[], boardId: string, status: Status): Card[] {
  const column = cards
    .filter((card) => card.boardId === boardId && card.status === status)
    .sort((a, b) => a.order - b.order);
  const orders = new Map(column.map((card, index) => [card.id, index]));
  return cards.map((card) => {
    const order = orders.get(card.id);
    return order === undefined || card.order === order ? card : { ...card, order };
  });
}

export function kanbanReducer(state: KanbanState, action: Action): KanbanState {
  switch (action.type) {
    case 'HYDRATE':
      return action.state;

    case 'CARD_CREATE': {
      const order = selectColumnCards(state, action.boardId, action.status).length;
      const card = createCard(action.boardId, action.status, action.input, order);
      return { ...state, cards: [...state.cards, card] };
    }

    case 'CARD_UPDATE': {
      const target = state.cards.find((card) => card.id === action.cardId);
      if (!target) return state;
      const updated = updateCard(target, action.input);
      return {
        ...state,
        cards: state.cards.map((card) => (card.id === action.cardId ? updated : card)),
      };
    }

    case 'CARD_DELETE': {
      const target = state.cards.find((card) => card.id === action.cardId);
      if (!target) return state;
      const remaining = state.cards.filter((card) => card.id !== action.cardId);
      return { ...state, cards: renumberColumn(remaining, target.boardId, target.status) };
    }

    case 'CARD_MOVE':
      return applyMove(state, action.move);

    case 'BOARD_CREATE': {
      const board = createBoard(action.name);
      return { ...state, boards: [...state.boards, board], activeBoardId: board.id };
    }

    case 'BOARD_RENAME': {
      const target = state.boards.find((board) => board.id === action.boardId);
      if (!target) return state;
      const renamed = renameBoard(target, action.name);
      return {
        ...state,
        boards: state.boards.map((board) => (board.id === action.boardId ? renamed : board)),
      };
    }

    case 'BOARD_DELETE': {
      if (!canDeleteBoard(state, action.boardId)) return state;
      const boards = state.boards.filter((board) => board.id !== action.boardId);
      const activeBoardId =
        state.activeBoardId === action.boardId ? boards[0]!.id : state.activeBoardId;
      return {
        ...state,
        boards,
        cards: state.cards.filter((card) => card.boardId !== action.boardId),
        activeBoardId,
      };
    }

    case 'BOARD_SELECT': {
      if (!state.boards.some((board) => board.id === action.boardId)) return state;
      if (state.activeBoardId === action.boardId) return state;
      return { ...state, activeBoardId: action.boardId };
    }

    case 'RESET':
      return createInitialState();
  }
}
