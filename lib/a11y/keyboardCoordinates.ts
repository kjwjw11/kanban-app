import type { KeyboardCoordinateGetter } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { STATUSES, type Status } from '../domain/types';

interface CardDragData {
  type: 'card';
  status: Status;
}

function adjacentStatus(current: Status, direction: 1 | -1): Status | null {
  const index = STATUSES.indexOf(current);
  const next = index + direction;
  return next >= 0 && next < STATUSES.length ? STATUSES[next]! : null;
}

/**
 * 좌우 이동은 우리 3-컬럼 도메인 순서(STATUSES)로 직접 목표 컬럼을 찾는다.
 * dnd-kit 기본 sortableKeyboardCoordinates의 코너-거리 계산은 첫 번째(최좌측)
 * 컬럼으로 되돌아가는 경로에서 자기 자신과의 충돌로 수렴해 멈추는 경우가 있어,
 * 컬럼 순서를 직접 아는 이 프로젝트에서는 결정론적 조회로 대체한다.
 * 상하 이동(컬럼 내 재정렬)은 기존 구현을 그대로 위임한다.
 */
export const columnAwareKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const { context } = args;

  if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
    const data = context.active?.data.current as CardDragData | undefined;
    if (data?.type === 'card') {
      const direction = event.code === 'ArrowRight' ? 1 : -1;
      const target = adjacentStatus(data.status, direction);
      if (target) {
        const rect = context.droppableRects.get(`column-${target}`);
        if (rect) {
          event.preventDefault();
          return { x: rect.left, y: rect.top };
        }
      }
    }
  }

  return sortableKeyboardCoordinates(event, args);
};
