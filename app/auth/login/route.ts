import { NextResponse } from 'next/server';
import { authSchema, formatAuthFieldErrors } from '../../../lib/auth/schema';
import { toLoginErrorMessage } from '../../../lib/auth/errors';
import { createClient } from '../../../lib/supabase/server';
import { checkRateLimit, getClientIp } from '../../../lib/auth/rateLimit';

// FR-5, FR-6, SC-4: 로그인. 실패 사유는 통일된 메시지로만 안내한다.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = authSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ fieldErrors: formatAuthFieldErrors(parsed.error) }, { status: 400 });
  }

  // 보안 리뷰(kanban-security-review) MEDIUM 항목: 계정 하나를 노리는 대입 공격과
  // 한 IP가 여러 이메일을 훑는 공격을 각각 다른 한도로 억제한다.
  const ip = getClientIp(request);
  const perIp = checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
  const perAccount = checkRateLimit(`login:account:${ip}:${parsed.data.email}`, 5, 15 * 60 * 1000);
  if (!perIp.success || !perAccount.success) {
    return NextResponse.json(
      { error: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.' },
      { status: 429 },
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return NextResponse.json({ error: toLoginErrorMessage() }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
