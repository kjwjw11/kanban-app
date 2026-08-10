import { NextResponse } from 'next/server';
import { authSchema, formatAuthFieldErrors } from '../../../lib/auth/schema';
import { toSignupErrorMessage } from '../../../lib/auth/errors';
import { createClient } from '../../../lib/supabase/server';
import { checkRateLimit, getClientIp } from '../../../lib/auth/rateLimit';

// FR-1~FR-4: 이메일/비밀번호 검증 후 회원가입. 성공 시 트리거가 보드 1개를 자동 생성한다.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = authSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ fieldErrors: formatAuthFieldErrors(parsed.error) }, { status: 400 });
  }

  // 보안 리뷰(kanban-security-review) MEDIUM 항목: 한 IP가 계정을 대량 생성하는 것을 억제한다.
  const ip = getClientIp(request);
  const { success } = checkRateLimit(`signup:ip:${ip}`, 10, 60 * 60 * 1000);
  if (!success) {
    return NextResponse.json(
      { error: '가입 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return NextResponse.json({ error: toSignupErrorMessage(error) }, { status: error.status ?? 400 });
  }

  // 이메일 확인이 켜져 있고 이미 확인된 계정으로 재가입을 시도하면, Supabase는 이메일 존재 여부
  // 유출을 막기 위해 에러 대신 identities: []인 user를 반환한다 (FR-3, SC-3).
  const isDuplicate = data.user !== null && data.user.identities?.length === 0;
  if (isDuplicate) {
    return NextResponse.json({ error: '이미 가입된 이메일입니다.' }, { status: 409 });
  }

  return NextResponse.json({ ok: true, confirmed: data.session !== null });
}
