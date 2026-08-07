export const STATUSES = ['todo', 'in_progress', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  todo: '할일',
  in_progress: '진행중',
  done: '완료',
};

export const LIMITS = {
  cardTitle: 100,
  cardDescription: 2000,
} as const;

export interface Board {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: string;
  boardId: string;
  title: string;
  description: string;
  dueDate: string | null;
  status: Status;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// FR-10: 사용자당 보드는 정확히 1개다.
export interface KanbanState {
  board: Board;
  cards: Card[];
}

export interface CardInput {
  title: string;
  description: string;
  dueDate: string | null;
}

export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}
