'use client';

import { useState } from 'react';
import type { Action } from '../../lib/domain/reducer';
import type { Board } from '../../lib/domain/types';
import { ConfirmDialog } from '../system/ConfirmDialog';
import { BoardNameDialog } from './BoardNameDialog';

interface BoardToolbarProps {
  boards: Board[];
  activeBoardId: string;
  dispatch: (action: Action) => void;
}

type NameDialogState = { mode: 'create' } | { mode: 'rename'; board: Board } | null;

export function BoardToolbar({ boards, activeBoardId, dispatch }: BoardToolbarProps) {
  const [nameDialog, setNameDialog] = useState<NameDialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Board | null>(null);

  const activeBoard = boards.find((board) => board.id === activeBoardId);
  // FR-36: 마지막 남은 보드는 삭제할 수 없다.
  const canDelete = boards.length > 1;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <nav aria-label="보드 목록" className="flex flex-wrap items-center gap-1">
        <ul className="flex flex-wrap items-center gap-1">
          {boards.map((board) => {
            const isActive = board.id === activeBoardId;
            return (
              <li key={board.id}>
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => dispatch({ type: 'BOARD_SELECT', boardId: board.id })}
                  className={`rounded-card min-h-11 border px-3 text-sm font-medium ${
                    isActive
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink-muted hover:bg-surface-muted'
                  }`}
                >
                  {board.name}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <button
        type="button"
        onClick={() => setNameDialog({ mode: 'create' })}
        className="rounded-card border-border text-ink-muted hover:bg-surface-muted flex h-11 items-center gap-1 border px-3 text-sm font-medium"
      >
        <PlusIcon />새 보드
      </button>

      {activeBoard && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setNameDialog({ mode: 'rename', board: activeBoard })}
            className="rounded-card border-border text-ink-muted hover:bg-surface-muted min-h-11 border px-3 text-sm font-medium"
          >
            이름 변경
          </button>
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => setDeleteTarget(activeBoard)}
            aria-label={`${activeBoard.name} 보드 삭제`}
            className="rounded-card border-border text-ink-muted hover:bg-surface-muted min-h-11 border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            보드 삭제
          </button>
        </div>
      )}

      <BoardNameDialog
        open={nameDialog !== null}
        mode={nameDialog?.mode ?? 'create'}
        initialName={nameDialog?.mode === 'rename' ? nameDialog.board.name : undefined}
        onCancel={() => setNameDialog(null)}
        onSubmit={(name) => {
          if (nameDialog?.mode === 'create') {
            dispatch({ type: 'BOARD_CREATE', name });
          } else if (nameDialog?.mode === 'rename') {
            dispatch({ type: 'BOARD_RENAME', boardId: nameDialog.board.id, name });
          }
          setNameDialog(null);
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="보드를 삭제할까요?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" 보드를 삭제하면 이 보드에 속한 모든 카드도 함께 삭제됩니다. 되돌릴 수 없습니다.`
            : undefined
        }
        confirmLabel="삭제"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) dispatch({ type: 'BOARD_DELETE', boardId: deleteTarget.id });
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M8 3v10M3 8h10" strokeLinecap="round" />
    </svg>
  );
}
