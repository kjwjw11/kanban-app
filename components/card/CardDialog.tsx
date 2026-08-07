'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { validateCardInput, type CardInputErrors } from '../../lib/domain/cards';
import { STATUS_LABEL, type Card, type CardInput, type Status } from '../../lib/domain/types';

interface CardDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  status: Status;
  card?: Card;
  onCancel: () => void;
  onSubmit: (input: CardInput) => void;
}

const EMPTY_INPUT: CardInput = { title: '', description: '', dueDate: null };

export function CardDialog({ open, mode, status, card, onCancel, onSubmit }: CardDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descId = useId();
  const dueId = useId();
  const titleInputId = `${titleId}-input`;
  const titleErrorId = `${titleId}-error`;

  const [draft, setDraft] = useState<CardInput>(EMPTY_INPUT);
  const [errors, setErrors] = useState<CardInputErrors>({});

  // FR-13: 다이얼로그가 열릴 때마다 원본 값으로 초안을 리셋해 취소 시 원값이 유지되게 한다.
  useEffect(() => {
    if (!open) return;
    setDraft(
      card
        ? { title: card.title, description: card.description, dueDate: card.dueDate }
        : EMPTY_INPUT,
    );
    setErrors({});
  }, [open, card]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      titleInputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleCancel() {
    setErrors({});
    onCancel();
  }

  function handleSubmit() {
    const result = validateCardInput(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    onSubmit(result.value);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="rounded-card border-border bg-surface text-ink backdrop:bg-ink/40 w-[min(32rem,calc(100vw-2rem))] border p-0 shadow-lg"
      onCancel={(event) => {
        event.preventDefault();
        handleCancel();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) handleCancel();
      }}
    >
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {mode === 'create' ? `${STATUS_LABEL[status]}에 카드 추가` : '카드 편집'}
        </h2>

        <div className="flex flex-col gap-1">
          <label htmlFor={titleInputId} className="text-ink-muted text-sm font-medium">
            제목
          </label>
          <input
            id={titleInputId}
            ref={titleInputRef}
            type="text"
            value={draft.title}
            maxLength={200}
            onChange={(event) => setDraft((prev) => ({ ...prev, title: event.target.value }))}
            className="rounded-card border-border text-ink min-h-11 border px-3 py-2 text-sm"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? titleErrorId : undefined}
          />
          {errors.title && (
            <p id={titleErrorId} className="text-danger text-xs">
              {errors.title}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={descId} className="text-ink-muted text-sm font-medium">
            설명
          </label>
          <textarea
            id={descId}
            value={draft.description}
            rows={4}
            onChange={(event) => setDraft((prev) => ({ ...prev, description: event.target.value }))}
            className="rounded-card border-border text-ink border px-3 py-2 text-sm"
          />
          {errors.description && <p className="text-danger text-xs">{errors.description}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={dueId} className="text-ink-muted text-sm font-medium">
            마감일
          </label>
          <input
            id={dueId}
            type="date"
            value={draft.dueDate ?? ''}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, dueDate: event.target.value || null }))
            }
            className="rounded-card border-border text-ink min-h-11 w-full border px-3 py-2 text-sm"
          />
          {errors.dueDate && <p className="text-danger text-xs">{errors.dueDate}</p>}
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-card border-border text-ink-muted hover:bg-surface-muted min-h-11 min-w-11 border px-4 text-sm font-medium"
          >
            취소
          </button>
          <button
            type="submit"
            className="rounded-card bg-accent text-accent-ink min-h-11 min-w-11 px-4 text-sm font-medium hover:opacity-90"
          >
            {mode === 'create' ? '추가' : '저장'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
