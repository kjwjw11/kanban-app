import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card } from '../../lib/domain/types';
import { DueDateBadge } from './DueDateBadge';

interface CardItemProps {
  card: Card;
  onEdit: (card: Card) => void;
  onDelete: (card: Card) => void;
}

export function CardItem({ card, onEdit, onDelete }: CardItemProps) {
  const hasDescription = card.description.trim().length > 0;

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: 'card', status: card.status, title: card.title },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`rounded-card border-border bg-surface border p-3 text-left shadow-sm ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`${card.title} 카드 이동. 스페이스 또는 엔터로 이동 모드에 진입합니다.`}
          className="rounded-card text-ink-subtle hover:bg-surface-muted mt-0.5 flex h-11 w-11 shrink-0 touch-none items-center justify-center"
        >
          <GripIcon />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <button
              type="button"
              onClick={() => onEdit(card)}
              className="text-ink min-h-11 flex-1 text-left text-sm font-medium break-words hover:underline"
            >
              {card.title}
            </button>
            <button
              type="button"
              onClick={() => onDelete(card)}
              aria-label={`${card.title} 카드 삭제`}
              className="rounded-card text-ink-subtle hover:bg-surface-muted hover:text-danger flex h-11 w-11 shrink-0 items-center justify-center"
            >
              <TrashIcon />
            </button>
          </div>
          {(hasDescription || card.dueDate) && (
            <div className="text-ink-subtle mt-1 flex flex-wrap items-center gap-2 text-xs">
              {hasDescription && (
                <span className="inline-flex items-center gap-1" title="설명 있음">
                  <DescriptionIcon />
                  설명
                </span>
              )}
              {card.dueDate && <DueDateBadge dueDate={card.dueDate} status={card.status} />}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="currentColor">
      <circle cx="5" cy="3" r="1.2" />
      <circle cx="11" cy="3" r="1.2" />
      <circle cx="5" cy="8" r="1.2" />
      <circle cx="11" cy="8" r="1.2" />
      <circle cx="5" cy="13" r="1.2" />
      <circle cx="11" cy="13" r="1.2" />
    </svg>
  );
}

function DescriptionIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M3 3h10M3 7h10M3 11h6" strokeLinecap="round" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path
        d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.4a1 1 0 0 0 1 .9h3.8a1 1 0 0 0 1-.9l.6-8.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
