import { createId } from './id';
import { LIMITS, type Board, type KanbanState } from './types';

export type BoardNameResult = { ok: true; value: string } | { ok: false; error: string };

export function validateBoardName(name: string): BoardNameResult {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { ok: false, error: '보드 이름을 입력하세요.' };
  if (trimmed.length > LIMITS.boardName) {
    return { ok: false, error: `보드 이름은 ${LIMITS.boardName}자 이하로 입력하세요.` };
  }
  return { ok: true, value: trimmed };
}

export function createBoard(name: string): Board {
  const now = new Date().toISOString();
  return { id: createId(), name, createdAt: now, updatedAt: now };
}

export function renameBoard(board: Board, name: string): Board {
  return { ...board, name, updatedAt: new Date().toISOString() };
}

/** FR-36: 최소 1개의 보드는 항상 존재한다. */
export function canDeleteBoard(state: KanbanState, boardId: string): boolean {
  return state.boards.length > 1 && state.boards.some((board) => board.id === boardId);
}
