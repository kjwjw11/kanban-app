import type { Active, Announcements, Over, ScreenReaderInstructions } from '@dnd-kit/core';
import { STATUS_LABEL, type Status } from '../domain/types';

interface CardDragData {
  type: 'card';
  status: Status;
  title: string;
}

function cardOf(active: Active | null): CardDragData | null {
  const data = active?.data.current as CardDragData | undefined;
  return data?.type === 'card' ? data : null;
}

function statusOf(over: Over | null): Status | null {
  const data = over?.data.current as { status?: Status } | undefined;
  return data?.status ?? null;
}

function indexOf(over: Over | null): number | null {
  const sortable = (over?.data.current as { sortable?: { index: number } } | undefined)?.sortable;
  return typeof sortable?.index === 'number' ? sortable.index : null;
}

function positionText(status: Status, index: number | null): string {
  return index === null
    ? `${STATUS_LABEL[status]} 컬럼으로`
    : `${STATUS_LABEL[status]} 컬럼 ${index + 1}번째 위치로`;
}

export function describeDragStart(active: Active | null): string {
  const card = cardOf(active);
  return card
    ? `${STATUS_LABEL[card.status]} 컬럼의 '${card.title}' 카드를 들었습니다.`
    : '카드를 들었습니다.';
}

export function describeDragOver(active: Active | null, over: Over | null): string {
  const card = cardOf(active);
  if (!card) return '';
  const status = statusOf(over);
  if (!status) return '드롭 가능한 영역을 벗어났습니다.';
  return `'${card.title}' 카드가 ${positionText(status, indexOf(over))} 이동 중입니다.`;
}

export function describeDragEnd(active: Active | null, over: Over | null): string {
  const card = cardOf(active);
  if (!card) return '이동을 마쳤습니다.';
  const status = statusOf(over);
  if (!over || !status) return `'${card.title}' 카드를 원래 위치로 되돌렸습니다.`;
  return `'${card.title}' 카드를 ${positionText(status, indexOf(over))} 이동했습니다.`;
}

export function describeDragCancel(active: Active | null): string {
  const card = cardOf(active);
  return card
    ? `'${card.title}' 카드 이동을 취소하고 원래 위치로 되돌렸습니다.`
    : '이동을 취소했습니다.';
}

/**
 * dnd-kit 내장 라이브 리전은 침묵시킨다 — 실제 안내는 우리 LiveRegion이
 * describeDrag*() 결과로 전담해 중복 낭독을 막는다.
 */
export const silentAnnouncements: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

export const koreanScreenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    '카드에서 스페이스 또는 엔터 키를 누르면 이동 모드로 들어갑니다. 방향키로 위치를 바꾸고, 스페이스 또는 엔터로 확정하거나 Esc로 취소하세요.',
};
