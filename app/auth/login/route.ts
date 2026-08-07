import { NextResponse } from 'next/server';
import { authSchema, formatAuthFieldErrors } from '../../../lib/auth/schema';
import { toLoginErrorMessage } from '../../../lib/auth/errors';
import { createClient } from '../../../lib/supabase/server';

// FR-5, FR-6, SC-4: 로그인. 실패 사유는 통일된 메시지로만 안내한다.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = authSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ fieldErrors: formatAuthFieldErrors(parsed.error) }, { status: 400 });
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
