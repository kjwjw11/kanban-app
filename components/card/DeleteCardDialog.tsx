'use client';

import type { Card } from '../../lib/domain/types';
import { ConfirmDialog } from '../system/ConfirmDialog';

interface DeleteCardDialogProps {
  open: boolean;
  card: Card | null;
  onCancel: () => void;
  onConfirm: (cardId: string) => void;
}

export function DeleteCardDialog({ open, card, onCancel, onConfirm }: DeleteCardDialogProps) {
  return (
    <ConfirmDialog
      open={open && card !== null}
      title="카드를 삭제할까요?"
      description={card ? `"${card.title}" 카드를 삭제하면 되돌릴 수 없습니다.` : undefined}
      confirmLabel="삭제"
      tone="danger"
      onCancel={onCancel}
      onConfirm={() => {
        if (card) onConfirm(card.id);
      }}
    />
  );
}
