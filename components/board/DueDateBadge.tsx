import { classifyDueDate, formatDueDate, type DueDateTone } from '../../lib/domain/dueDate';
import type { Status } from '../../lib/domain/types';

interface DueDateBadgeProps {
  dueDate: string;
  status: Status;
}

const TONE_STYLE: Record<DueDateTone, string> = {
  overdue: 'bg-danger-soft text-danger',
  soon: 'bg-warn-soft text-warn',
  later: 'bg-ok-soft text-done',
  muted: 'bg-surface-muted text-ink-muted',
};

// FR-41: 색상만이 아니라 아이콘/텍스트로도 지남·임박·여유를 구분한다.
const TONE_ICON: Record<DueDateTone, string> = {
  overdue: '⚠',
  soon: '⏰',
  later: '📅',
  muted: '✓',
};

export function DueDateBadge({ dueDate, status }: DueDateBadgeProps) {
  const info = classifyDueDate(dueDate, status);
  if (!info) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONE_STYLE[info.tone]}`}
    >
      <span aria-hidden="true">{TONE_ICON[info.tone]}</span>
      <span>
        {formatDueDate(info.dueDate)} · {info.label}
      </span>
    </span>
  );
}
