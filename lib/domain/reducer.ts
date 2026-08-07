import { createCard, updateCard } from './cards';
import { applyMove, type Move } from './move';
import { selectColumnCards } from './selectors';
import type { Card, CardInput, KanbanState, Status } from './types';

export type Action =
  | { type: 'HYDRATE'; state: KanbanState }
  | { type: 'CARD_CREATE'; status: Status; input: CardInput }
  | { type: 'CARD_UPDATE'; cardId: string; input: CardInput }
  | { type: 'CARD_DELETE'; cardId: string }
  | { type: 'CARD_MOVE'; move: Move };

function renumberColumn(cards: Card[], status: Status): Card[] {
  const column = cards.filter((card) => card.status === status).sort((a, b) => a.order - b.order);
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
      const order = selectColumnCards(state, action.status).length;
      const card = createCard(state.board.id, action.status, action.input, order);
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
      return { ...state, cards: renumberColumn(remaining, target.status) };
    }

    case 'CARD_MOVE':
      return applyMove(state, action.move);
  }
}
