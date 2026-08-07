import type { Card } from '../domain/types';

export interface CardDiff {
  toUpsert: Card[];
  toDeleteIds: string[];
}

/**
 * reducer는 변경되지 않은 카드의 참조를 그대로 유지하므로, 참조 비교만으로
 * 실제로 달라진 카드를 골라낼 수 있다 (신규/수정/이동 모두 upsert로 통일).
 */
export function diffCards(prev: Card[], next: Card[]): CardDiff {
  const prevMap = new Map(prev.map((card) => [card.id, card]));
  const nextMap = new Map(next.map((card) => [card.id, card]));

  const toUpsert: Card[] = [];
  for (const [id, card] of nextMap) {
    if (prevMap.get(id) !== card) toUpsert.push(card);
  }

  const toDeleteIds: string[] = [];
  for (const id of prevMap.keys()) {
    if (!nextMap.has(id)) toDeleteIds.push(id);
  }

  return { toUpsert, toDeleteIds };
}
