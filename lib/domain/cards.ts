import { createId } from './id';
import { LIMITS, type Card, type CardInput, type Status } from './types';

export interface CardInputErrors {
  title?: string;
  description?: string;
  dueDate?: string;
}

export type ValidationResult =
  { ok: true; value: CardInput } | { ok: false; errors: CardInputErrors };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day
  );
}

export function validateCardInput(input: CardInput): ValidationResult {
  const errors: CardInputErrors = {};

  const title = input.title.trim();
  if (title.length === 0) {
    errors.title = '제목을 입력하세요.';
  } else if (title.length > LIMITS.cardTitle) {
    errors.title = `제목은 ${LIMITS.cardTitle}자 이하로 입력하세요.`;
  }

  const description = input.description.trim();
  if (description.length > LIMITS.cardDescription) {
    errors.description = `설명은 ${LIMITS.cardDescription}자 이하로 입력하세요.`;
  }

  const dueDate = input.dueDate?.trim() ? input.dueDate.trim() : null;
  if (dueDate !== null && (!DATE_PATTERN.test(dueDate) || !isRealDate(dueDate))) {
    errors.dueDate = '마감일 형식이 올바르지 않습니다.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { title, description, dueDate } };
}

export function createCard(boardId: string, status: Status, input: CardInput, order: number): Card {
  const now = new Date().toISOString();
  return {
    id: createId(),
    boardId,
    title: input.title,
    description: input.description,
    dueDate: input.dueDate,
    status,
    order,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateCard(card: Card, input: CardInput): Card {
  return {
    ...card,
    title: input.title,
    description: input.description,
    dueDate: input.dueDate,
    updatedAt: new Date().toISOString(),
  };
}
