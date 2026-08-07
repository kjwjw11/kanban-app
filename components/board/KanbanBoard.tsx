'use client';

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragCancelEvent,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useState } from 'react';
import {
  describeDragCancel,
  describeDragEnd,
  describeDragOver,
  describeDragStart,
  koreanScreenReaderInstructions,
  silentAnnouncements,
} from '../../lib/a11y/announcements';
import { columnAwareKeyboardCoordinates } from '../../lib/a11y/keyboardCoordinates';
import type { Action } from '../../lib/domain/reducer';
import { resolveDrop } from '../../lib/domain/move';
import { selectCard, selectColumnCards } from '../../lib/domain/selectors';
import { STATUSES, type Card, type KanbanState, type Status } from '../../lib/domain/types';
import { LiveRegion } from '../system/LiveRegion';
import { CardOverlay } from './CardOverlay';
import { Column } from './Column';

interface KanbanBoardProps {
  state: KanbanState;
  boardId: string;
  dispatch: (action: Action) => void;
  onAddCard: (status: Status) => void;
  onEditCard: (card: Card) => void;
  onDeleteCard: (card: Card) => void;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const handleChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return reduced;
}

export function KanbanBoard({
  state,
  boardId,
  dispatch,
  onAddCard,
  onEditCard,
  onDeleteCard,
}: KanbanBoardProps) {
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [liveMessage, setLiveMessage] = useState('');
  const prefersReducedMotion = usePrefersReducedMotion();

  const sensors = useSensors(
    // FR-26: 8px 이동 전에는 드래그로 간주하지 않아 클릭/텍스트 선택과 충돌하지 않는다.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    // NFR-14 / US-10: 길게 눌러야 들리므로 세로 스크롤 제스처와 구분된다.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    // FR-27~30: Space/Enter로 들고, 방향키로 이동, Enter 확정, Esc 취소.
    useSensor(KeyboardSensor, { coordinateGetter: columnAwareKeyboardCoordinates }),
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveCard(selectCard(state, String(event.active.id)) ?? null);
    setLiveMessage(describeDragStart(event.active));
  }

  function handleDragOver(event: DragOverEvent) {
    setLiveMessage(describeDragOver(event.active, event.over));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setLiveMessage(describeDragEnd(active, over));
    setActiveCard(null);

    // FR-23: 유효한 드롭 영역 밖이면 원래 위치로 복귀 — dispatch하지 않는다.
    if (!over) return;

    const overData = over.data.current as
      { status?: Status; sortable?: { index: number } } | undefined;
    if (!overData?.status) return;

    const index =
      overData.sortable?.index ?? selectColumnCards(state, boardId, overData.status).length;

    const move = resolveDrop(state, boardId, String(active.id), {
      status: overData.status,
      index,
    });
    // FR-22: 제자리 드롭이면 resolveDrop이 null을 반환한다 → dispatch/저장 생략.
    if (!move) return;

    dispatch({ type: 'CARD_MOVE', move });
  }

  function handleDragCancel(event: DragCancelEvent) {
    setLiveMessage(describeDragCancel(event.active));
    setActiveCard(null);
  }

  return (
    <DndContext
      id="kanban-dnd-context"
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{
        announcements: silentAnnouncements,
        screenReaderInstructions: koreanScreenReaderInstructions,
      }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex flex-1 flex-col gap-4 md:grid md:grid-cols-3">
        {STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            cards={selectColumnCards(state, boardId, status)}
            onAddCard={onAddCard}
            onEditCard={onEditCard}
            onDeleteCard={onDeleteCard}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={prefersReducedMotion ? null : undefined}>
        {activeCard ? <CardOverlay card={activeCard} /> : null}
      </DragOverlay>
      <LiveRegion message={liveMessage} />
    </DndContext>
  );
}
