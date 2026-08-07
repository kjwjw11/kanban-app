import { createClient } from '../supabase/client';
import type { Card } from '../domain/types';
import { toCardRow, toDomainCard } from './mappers';

export type CardListResult = { kind: 'ok'; cards: Card[] } | { kind: 'error'; message: string };
export type CardWriteResult = { kind: 'ok' } | { kind: 'error'; message: string };

// FR-14: 소유 보드에 속한 카드만 RLS를 통해 반환된다.
export async function listByBoard(boardId: string): Promise<CardListResult> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('cards')
    .select('*')
    .eq('board_id', boardId)
    .order('status')
    .order('order_index');

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok', cards: data.map(toDomainCard) };
}

// FR-15: board_id가 요청자 소유가 아니면 cards_insert_own 정책이 거부한다.
export async function createCard(card: Card): Promise<CardWriteResult> {
  const supabase = createClient();
  const { error } = await supabase.from('cards').insert(toCardRow(card));

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok' };
}

// FR-16: 제목·설명·마감일 수정. cards_update_own 정책이 소유권을 강제한다.
export async function updateCard(card: Card): Promise<CardWriteResult> {
  const supabase = createClient();
  const { error } = await supabase
    .from('cards')
    .update({ title: card.title, description: card.description, due_date: card.dueDate })
    .eq('id', card.id);

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok' };
}

// FR-21, frontend-setup NFR-4: 드롭 확정 시 영향받은 카드(최대 2개 컬럼)를 1회의 요청으로 반영한다.
export async function upsertMany(cards: Card[]): Promise<CardWriteResult> {
  if (cards.length === 0) return { kind: 'ok' };

  const supabase = createClient();
  const { error } = await supabase.from('cards').upsert(cards.map(toCardRow));

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok' };
}

// FR-17: cards_delete_own 정책이 소유권을 강제한다.
export async function removeCard(cardId: string): Promise<CardWriteResult> {
  const supabase = createClient();
  const { error } = await supabase.from('cards').delete().eq('id', cardId);

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok' };
}
