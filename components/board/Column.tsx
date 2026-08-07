import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { STATUS_LABEL, type Card, type Status } from '../../lib/domain/types';
import { CardItem } from './CardItem';

interface ColumnProps {
  status: Status;
  cards: Card[];
  onAddCard: (status: Status) => void;
  onEditCard: (card: Card) => void;
  onDeleteCard: (card: Card) => void;
}

export function Column({ status, cards, onAddCard, onEditCard, onDeleteCard }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: { type: 'column', status },
  });

  return (
    <section
      aria-label={`${STATUS_LABEL[status]} 컬럼, 카드 ${cards.length}개`}
      className="rounded-card border-border bg-surface flex min-h-64 flex-col border md:h-[calc(100vh-13rem)]"
    >
      <header className="border-border flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-ink font-semibold">{STATUS_LABEL[status]}</h2>
          <span
            className="bg-surface-muted text-ink-muted rounded-full px-2 py-0.5 text-xs font-medium"
            aria-hidden="true"
          >
            {cards.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddCard(status)}
          aria-label={`${STATUS_LABEL[status]}에 카드 추가`}
          className="rounded-card text-ink-muted hover:bg-surface-muted hover:text-accent flex h-11 w-11 items-center justify-center"
        >
          <PlusIcon />
        </button>
      </header>
      <ul
        ref={setNodeRef}
        className={`flex-1 space-y-2 overflow-y-auto p-3 transition-colors ${isOver ? 'bg-accent-soft' : ''}`}
        aria-label={`${STATUS_LABEL[status]} 카드 목록`}
      >
        <SortableContext
          items={cards.map((card) => card.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.length === 0 ? (
            <li
              className="rounded-card border-border-strong text-ink-subtle border border-dashed px-3 py-6 text-center text-sm"
              aria-hidden="true"
            >
              카드가 없습니다. 새 카드를 추가해 보세요.
            </li>
          ) : (
            cards.map((card) => (
              <li key={card.id}>
                <CardItem card={card} onEdit={onEditCard} onDelete={onDeleteCard} />
              </li>
            ))
          )}
        </SortableContext>
      </ul>
    </section>
  );
}

function PlusIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M8 3v10M3 8h10" strokeLinecap="round" />
    </svg>
  );
}
