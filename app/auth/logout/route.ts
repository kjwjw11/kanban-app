import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

// FR-7, SC-5: 로그아웃 시 세션을 즉시 무효화한다.
export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
