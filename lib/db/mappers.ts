import type { Board, Card, Status } from '../domain/types';
import type { Tables } from '../supabase/types';

type BoardRow = Tables<'boards'>;
type CardRow = Tables<'cards'>;

// T-034: DB row(snake_case, order_index) ↔ 도메인 타입(camelCase, order) 매핑.

export function toDomainBoard(row: BoardRow): Board {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toDomainCard(row: CardRow): Card {
  return {
    id: row.id,
    boardId: row.board_id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    status: row.status as Status,
    order: row.order_index,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toCardRow(card: Card): Omit<CardRow, 'created_at' | 'updated_at'> {
  return {
    id: card.id,
    board_id: card.boardId,
    title: card.title,
    description: card.description,
    due_date: card.dueDate,
    status: card.status,
    order_index: card.order,
  };
}
