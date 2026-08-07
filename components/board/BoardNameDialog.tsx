'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { validateBoardName } from '../../lib/domain/boards';

interface BoardNameDialogProps {
  open: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}

export function BoardNameDialog({
  open,
  mode,
  initialName,
  onCancel,
  onSubmit,
}: BoardNameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const inputId = `${titleId}-input`;
  const errorId = `${titleId}-error`;

  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    setName(initialName ?? '');
    setError(undefined);
  }, [open, initialName]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleCancel() {
    setError(undefined);
    onCancel();
  }

  function handleSubmit() {
    const result = validateBoardName(name);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSubmit(result.value);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="rounded-card border-border bg-surface text-ink backdrop:bg-ink/40 w-[min(24rem,calc(100vw-2rem))] border p-0 shadow-lg"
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
          {mode === 'create' ? '새 보드 만들기' : '보드 이름 변경'}
        </h2>

        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="text-ink-muted text-sm font-medium">
            보드 이름
          </label>
          <input
            id={inputId}
            ref={inputRef}
            type="text"
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            className="rounded-card border-border text-ink min-h-11 border px-3 py-2 text-sm"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          {error && (
            <p id={errorId} className="text-danger text-xs">
              {error}
            </p>
          )}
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
            {mode === 'create' ? '만들기' : '저장'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
