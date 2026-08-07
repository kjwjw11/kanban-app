import { STATUSES, type Card, type KanbanState, type Status } from './types';

export function selectColumnCards(state: KanbanState, status: Status): Card[] {
  return state.cards.filter((card) => card.status === status).sort((a, b) => a.order - b.order);
}

export function selectCounts(state: KanbanState): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<
    Status,
    number
  >;
  for (const card of state.cards) {
    counts[card.status] += 1;
  }
  return counts;
}

export function selectCard(state: KanbanState, cardId: string): Card | undefined {
  return state.cards.find((card) => card.id === cardId);
}
