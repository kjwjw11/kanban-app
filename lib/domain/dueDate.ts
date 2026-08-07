import type { Status } from './types';

export type DueDateTone = 'overdue' | 'soon' | 'later' | 'muted';

export interface DueDateInfo {
  dueDate: string;
  tone: DueDateTone;
  daysUntilDue: number;
  label: string;
}

const SOON_THRESHOLD_DAYS = 3;
const MS_PER_DAY = 86_400_000;

function toLocalMidnight(value: string): Date | null {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toneLabel(days: number, tone: DueDateTone): string {
  // FR-42: 완료 카드는 지연 문구를 노출하지 않는다.
  if (tone === 'muted') return '완료';
  if (days < 0) return `${-days}일 지남`;
  if (days === 0) return '오늘 마감';
  if (days === 1) return '내일 마감';
  return `${days}일 남음`;
}

/** FR-40~42: 지남 / 오늘·임박 / 여유로 판정하되, 완료 카드는 지연 경고를 띄우지 않는다. */
export function classifyDueDate(
  dueDate: string | null,
  status: Status,
  now: Date = new Date(),
): DueDateInfo | null {
  if (!dueDate) return null;
  const due = toLocalMidnight(dueDate);
  if (!due) return null;

  const daysUntilDue = Math.round((due.getTime() - startOfLocalDay(now).getTime()) / MS_PER_DAY);

  let tone: DueDateTone;
  if (status === 'done') {
    tone = 'muted';
  } else if (daysUntilDue < 0) {
    tone = 'overdue';
  } else if (daysUntilDue <= SOON_THRESHOLD_DAYS) {
    tone = 'soon';
  } else {
    tone = 'later';
  }

  return { dueDate, tone, daysUntilDue, label: toneLabel(daysUntilDue, tone) };
}

export function formatDueDate(dueDate: string): string {
  const date = toLocalMidnight(dueDate);
  if (!date) return dueDate;
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}
