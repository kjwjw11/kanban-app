export const STATUSES = ['todo', 'in_progress', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  todo: '할일',
  in_progress: '진행중',
  done: '완료',
};

export const SCHEMA_VERSION = 1;

export const LIMITS = {
  boardName: 50,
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

export interface KanbanState {
  schemaVersion: typeof SCHEMA_VERSION;
  boards: Board[];
  cards: Card[];
  activeBoardId: string;
}

export interface CardInput {
  title: string;
  description: string;
  dueDate: string | null;
}

export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}
