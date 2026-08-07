-- T-005: 사용자당 보드 정확히 1개(FR-10)를 user_id의 unique 제약으로 DB 레벨에서 강제한다.
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default '내 보드',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
