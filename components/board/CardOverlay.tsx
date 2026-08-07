import type { Card } from '../../lib/domain/types';

interface CardOverlayProps {
  card: Card;
}

/** FR-16: 들어 올려진 카드의 시각 상태 — 드래그 중 커서를 따라다니는 사본. */
export function CardOverlay({ card }: CardOverlayProps) {
  const hasDescription = card.description.trim().length > 0;

  return (
    <article className="rounded-card border-accent bg-surface w-72 cursor-grabbing border-2 p-3 shadow-lg">
      <p className="text-ink text-sm font-medium">{card.title}</p>
      {hasDescription && <p className="text-ink-subtle mt-1 text-xs">설명 있음</p>}
    </article>
  );
}
