-- T-006: 카드 필드와 유효성 규칙(frontend-setup FR-6~9)을 스키마 제약으로 이관한다.
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  due_date date,
  status text not null check (status in ('todo', 'in_progress', 'done')),
  order_index integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- T-007: 컬럼별 카드 목록 조회·정렬 성능을 위한 복합 인덱스.
create index cards_board_status_order_idx on public.cards (board_id, status, order_index);
