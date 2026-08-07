-- 보안 어드바이저 권고: handle_new_user()는 트리거 전용이므로 PostgREST RPC 노출을 차단한다.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
