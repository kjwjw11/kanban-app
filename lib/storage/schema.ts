import { z } from 'zod';
import { LIMITS, SCHEMA_VERSION, STATUSES } from '../domain/types';

const isoString = z.string().min(1);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const boardSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(LIMITS.boardName),
  createdAt: isoString,
  updatedAt: isoString,
});

const cardSchema = z.object({
  id: z.string().min(1),
  boardId: z.string().min(1),
  title: z.string().min(1).max(LIMITS.cardTitle),
  description: z.string().max(LIMITS.cardDescription),
  dueDate: dateString.nullable(),
  status: z.enum(STATUSES),
  order: z.number().int().min(0),
  createdAt: isoString,
  updatedAt: isoString,
});

export const kanbanStateSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    boards: z.array(boardSchema).min(1),
    cards: z.array(cardSchema),
    activeBoardId: z.string().min(1),
  })
  .superRefine((state, ctx) => {
    const boardIds = new Set(state.boards.map((board) => board.id));

    if (!boardIds.has(state.activeBoardId)) {
      ctx.addIssue({
        code: 'custom',
        message: 'activeBoardId가 존재하는 보드를 가리키지 않습니다.',
        path: ['activeBoardId'],
      });
    }

    state.cards.forEach((card, index) => {
      if (!boardIds.has(card.boardId)) {
        ctx.addIssue({
          code: 'custom',
          message: `카드가 존재하지 않는 보드를 참조합니다: ${card.boardId}`,
          path: ['cards', index, 'boardId'],
        });
      }
    });
  });
