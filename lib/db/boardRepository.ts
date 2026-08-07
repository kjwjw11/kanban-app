import { createClient } from '../supabase/client';
import type { Board } from '../domain/types';
import { toDomainBoard } from './mappers';

export type BoardResult = { kind: 'ok'; board: Board } | { kind: 'error'; message: string };

// FR-14 전제: RLS가 자동으로 로그인 사용자의 보드 1건만 반환한다(user_id unique이므로 결과도 항상 1건).
export async function getMyBoard(): Promise<BoardResult> {
  const supabase = createClient();
  const { data, error } = await supabase.from('boards').select('*').single();

  if (error) return { kind: 'error', message: error.message };
  return { kind: 'ok', board: toDomainBoard(data) };
}
