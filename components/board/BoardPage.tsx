'use client';

import { useState } from 'react';
import { CardDialog } from '../card/CardDialog';
import { DeleteCardDialog } from '../card/DeleteCardDialog';
import { selectActiveBoard } from '../../lib/domain/selectors';
import type { Card, CardInput, Status } from '../../lib/domain/types';
import { StorageAlert } from '../system/StorageAlert';
import { BoardToolbar } from './BoardToolbar';
import { KanbanBoard } from './KanbanBoard';
import { useKanban } from './KanbanContext';

type CardDialogState = { mode: 'create'; status: Status } | { mode: 'edit'; card: Card } | null;

export function BoardPage() {
  const { state, hydrated, dispatch, alert, dismissAlert, tabChanged, dismissTabChanged } =
    useKanban();
  const [cardDialog, setCardDialog] = useState<CardDialogState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Card | null>(null);

  if (!hydrated) {
    return <BoardSkeleton />;
  }

  const board = selectActiveBoard(state);

  function handleSubmit(input: CardInput) {
    if (!board || !cardDialog) return;
    if (cardDialog.mode === 'create') {
      dispatch({ type: 'CARD_CREATE', boardId: board.id, status: cardDialog.status, input });
    } else {
      dispatch({ type: 'CARD_UPDATE', cardId: cardDialog.card.id, input });
    }
    setCardDialog(null);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-ink text-2xl font-bold">{board?.name ?? '칸반 보드'}</h1>
        <BoardToolbar
          boards={state.boards}
          activeBoardId={state.activeBoardId}
          dispatch={dispatch}
        />
        <p className="text-ink-subtle text-sm">데이터는 이 브라우저에만 저장됩니다.</p>
      </header>

      <StorageAlert
        alert={alert}
        tabChanged={tabChanged}
        onDismissAlert={dismissAlert}
        onDismissTabChanged={dismissTabChanged}
        onReset={() => dispatch({ type: 'RESET' })}
      />

      {board && (
        <KanbanBoard
          state={state}
          boardId={board.id}
          dispatch={dispatch}
          onAddCard={(status) => setCardDialog({ mode: 'create', status })}
          onEditCard={(card) => setCardDialog({ mode: 'edit', card })}
          onDeleteCard={setDeleteTarget}
        />
      )}

      <CardDialog
        open={cardDialog !== null}
        mode={cardDialog?.mode ?? 'create'}
        status={
          cardDialog?.mode === 'create' ? cardDialog.status : (cardDialog?.card.status ?? 'todo')
        }
        card={cardDialog?.mode === 'edit' ? cardDialog.card : undefined}
        onCancel={() => setCardDialog(null)}
        onSubmit={handleSubmit}
      />

      <DeleteCardDialog
        open={deleteTarget !== null}
        card={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={(cardId) => {
          dispatch({ type: 'CARD_DELETE', cardId });
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div
      className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">보드를 불러오는 중입니다.</span>
      <div className="bg-surface-muted h-8 w-48 animate-pulse rounded" />
      <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="rounded-card bg-surface-muted h-64 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
