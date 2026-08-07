-- T-009: 회원가입 시 보드 1개 자동 생성(FR-4, FR-11)을 애플리케이션 코드가 아닌
-- DB 트리거로 원자적으로 보장한다. SECURITY DEFINER로 RLS를 우회해 삽입한다.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.boards (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
