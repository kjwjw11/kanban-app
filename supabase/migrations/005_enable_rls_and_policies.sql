-- T-011~T-018: RLS 활성화 및 소유권 기반 접근 제어 정책.
-- boards에는 INSERT/DELETE 정책을 의도적으로 두지 않는다 → 기본 거부.
-- 클라이언트(anon/authenticated)는 보드를 생성·삭제할 수 없다(FR-11, FR-12).
-- 유일한 삽입 경로는 SECURITY DEFINER 트리거(handle_new_user)뿐이다.

alter table public.boards enable row level security;
alter table public.cards enable row level security;

-- boards: SELECT — 자신의 보드만 조회 (FR-14 전제)
create policy "boards_select_own"
on public.boards
for select
to authenticated
using (user_id = auth.uid());

-- boards: UPDATE — 자신의 보드만 수정 (향후 확장 대비, 현재 UI 없음)
create policy "boards_update_own"
on public.boards
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- cards: SELECT — 소유 보드에 속한 카드만 조회 (FR-14, FR-18, SC-8, SC-9)
create policy "cards_select_own"
on public.cards
for select
to authenticated
using (
  exists (
    select 1 from public.boards
    where boards.id = cards.board_id
      and boards.user_id = auth.uid()
  )
);

-- cards: INSERT — 소유 보드에만 생성 가능 (FR-15, SC-11)
create policy "cards_insert_own"
on public.cards
for insert
to authenticated
with check (
  exists (
    select 1 from public.boards
    where boards.id = cards.board_id
      and boards.user_id = auth.uid()
  )
);

-- cards: UPDATE — 소유 카드만 수정 가능, 수정 후에도 소유권 유지 (FR-16, FR-19, SC-10)
create policy "cards_update_own"
on public.cards
for update
to authenticated
using (
  exists (
    select 1 from public.boards
    where boards.id = cards.board_id
      and boards.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.boards
    where boards.id = cards.board_id
      and boards.user_id = auth.uid()
  )
);

-- cards: DELETE — 소유 카드만 삭제 가능 (FR-17, SC-10)
create policy "cards_delete_own"
on public.cards
for delete
to authenticated
using (
  exists (
    select 1 from public.boards
    where boards.id = cards.board_id
      and boards.user_id = auth.uid()
  )
);
