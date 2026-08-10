# 보안 체크리스트 (Next.js + TypeScript + Supabase + Vercel / 칸반보드)

각 항목은 "왜 위험한가"까지 이해하고 판단에 활용할 것 — 아래 예시는 전형적인 패턴일 뿐,
실제 코드가 예시와 글자 그대로 안 맞아도 같은 원리의 문제라면 findings에 포함한다.

## 1. Supabase RLS(Row Level Security) 정책

이 앱은 브라우저가 `anon` 키로 테이블을 직접 호출하므로, **RLS가 사실상 유일한 접근
제어 계층**이다. RLS가 없거나 조건이 느슨하면 로그인한 아무 사용자나 다른 사용자의 보드/카드를
읽고 쓸 수 있다.

점검 포인트:
- 새 테이블을 추가했는데 `enable row level security`가 빠짐 (기본값은 RLS 비활성 = 전체 공개)
- `using`/`with check` 조건이 `true`이거나, `auth.uid()`와 소유자 컬럼을 비교하지 않음
- `select`만 막고 `update`/`delete`/`insert` 정책을 빠뜨림 (정책은 명령어별로 따로 적용된다)
- 자식 테이블(`cards`)의 정책이 부모(`boards`)의 소유권을 `exists` 서브쿼리로 제대로 타는지
  — 서브쿼리 없이 `cards.board_id`만 비교하면 소유권 검증이 안 됨
- `with check`을 빠뜨려서 UPDATE 시 소유권이 다른 보드로 레코드를 "탈출"시킬 수 있음
  (using만 체크하고 with check이 없으면, 내가 가진 카드를 남의 board_id로 바꿔치기 가능)

**취약한 코드** (RLS 정책 — UPDATE에 with check 없음):
```sql
create policy "cards_update_own"
on public.cards
for update
to authenticated
using (
  exists (select 1 from public.boards where boards.id = cards.board_id and boards.user_id = auth.uid())
);
-- with check이 없으므로, UPDATE로 board_id를 다른 사람의 보드로 바꿔치기 해도 통과된다.
```

**안전한 코드**:
```sql
create policy "cards_update_own"
on public.cards
for update
to authenticated
using (
  exists (select 1 from public.boards where boards.id = cards.board_id and boards.user_id = auth.uid())
)
with check (
  exists (select 1 from public.boards where boards.id = cards.board_id and boards.user_id = auth.uid())
);
```

**취약한 코드** (테이블 추가했지만 RLS 활성화 누락):
```sql
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  card_id uuid references public.cards(id),
  body text,
  user_id uuid references auth.users(id)
);
-- enable row level security가 없으므로 anon 키로 전체 테이블 조회/수정 가능
```

**안전한 코드**:
```sql
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  card_id uuid references public.cards(id),
  body text,
  user_id uuid references auth.users(id)
);

alter table public.comments enable row level security;

create policy "comments_select_own"
on public.comments for select to authenticated
using (
  exists (
    select 1 from public.cards
    join public.boards on boards.id = cards.board_id
    where cards.id = comments.card_id and boards.user_id = auth.uid()
  )
);
```

## 2. service_role 키 vs anon 키

`service_role` 키는 RLS를 완전히 우회한다. 이 키가 클라이언트(브라우저) 번들에 들어가면
공격자가 모든 테이블을 무제한으로 읽고 쓸 수 있다. 이 프로젝트는 `NEXT_PUBLIC_SUPABASE_ANON_KEY`만
써야 하며, `service_role` 키는 서버 전용 코드(cron, admin 스크립트 등)에서만, 그것도
`NEXT_PUBLIC_` 접두사 없이 써야 한다.

점검 포인트:
- `lib/supabase/client.ts` (브라우저용)에서 `SERVICE_ROLE` 이름이 들어간 환경변수를 참조하는지
- `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY` 같은 이름 자체가 이미 사고 — `NEXT_PUBLIC_` 접두사가
  붙은 변수는 Next.js가 클라이언트 번들에 그대로 포함시킨다
- `'use client'` 컴포넌트나 클라이언트에서 import되는 파일에서 `service_role` 키를 쓰는 클라이언트를
  생성하는지

**취약한 코드**:
```ts
// lib/supabase/adminClient.ts — 'use client' 컴포넌트에서 import됨
export function createAdminClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!, // NEXT_PUBLIC_ 접두사로 브라우저에 노출됨
  );
}
```

**안전한 코드**:
```ts
// lib/supabase/adminClient.ts — 서버 전용 코드(Route Handler, Server Action)에서만 import
import 'server-only';

export function createAdminClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!, // NEXT_PUBLIC_ 접두사 없음 = 서버에만 존재
    { cookies: { getAll: () => [], setAll: () => {} } },
  );
}
```
`import 'server-only'`를 추가하면 이 파일이 실수로 클라이언트 번들에 포함될 경우 빌드
타임에 에러가 나서 사고를 미리 막아준다.

## 3. API 라우트 / Server Action의 인가(authorization) 누락 — IDOR

이 앱처럼 RLS로 보호되는 직접 쿼리 구조라면 IDOR은 RLS가 대신 막아준다. 하지만 **RLS가
적용되지 않는 경로**(Route Handler 안에서 `service_role` 클라이언트를 쓰거나, `.rpc()`로
`SECURITY DEFINER` 함수를 호출하는 경우)에서는 함수/핸들러가 직접 소유권을 검증해야 한다.
ID를 파라미터로 받아 소유권 확인 없이 조회/수정/삭제하면 다른 사용자의 리소스 ID를 넣어
접근할 수 있다.

점검 포인트:
- Route Handler나 Server Action이 `service_role` 클라이언트(RLS 우회)로 쿼리하면서, 요청의
  `boardId`/`cardId`가 현재 로그인 사용자 소유인지 별도로 확인하지 않는지
- `SECURITY DEFINER` Postgres 함수를 `.rpc()`로 호출할 때 함수 내부에서 `auth.uid()`로
  소유권을 검증하는지

**취약한 코드**:
```ts
// app/api/cards/[id]/route.ts — service_role로 RLS를 우회하면서 소유권 확인 없음
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const admin = createAdminClient(); // service_role — RLS 미적용
  await admin.from('cards').delete().eq('id', params.id);
  return NextResponse.json({ ok: true });
  // 로그인만 되어 있으면 다른 사용자의 카드 id를 넣어도 삭제된다
}
```

**안전한 코드**:
```ts
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const supabase = await createClient(); // anon 키 + 사용자 세션 → RLS가 소유권을 강제
  const { error } = await supabase.from('cards').delete().eq('id', params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ ok: true });
}
```
가능하면 `service_role` 클라이언트 대신 사용자 세션이 실린 `anon` 클라이언트를 써서 RLS가
그대로 소유권을 검증하게 하는 것이 이 프로젝트의 기본 방침과 일치한다. `service_role`이
꼭 필요하다면(예: 관리자 기능) 핸들러 안에서 명시적으로 소유권을 재확인해야 한다.

## 4. Server/Client Component 경계의 시크릿·데이터 유출

Server Component에서 읽은 값을 Client Component에 prop으로 넘기면 그대로 클라이언트
번들/HTML에 직렬화된다. `NEXT_PUBLIC_` 없는 환경변수는 서버에서만 읽어야 하고, 클라이언트로
전달하는 객체에 불필요한 필드(다른 사용자 이메일, 내부 ID 등)를 통째로 넘기지 않는다.

**취약한 코드**:
```tsx
// app/board/page.tsx (Server Component)
export default async function BoardPage() {
  const { data: user } = await supabase.auth.admin.getUserById(userId); // 관리자 API, 민감 필드 포함
  return <BoardClient user={user} />; // user 전체(내부 메타데이터 포함)가 클라이언트로 직렬화됨
}
```

**안전한 코드**:
```tsx
export default async function BoardPage() {
  const { data: { user } } = await supabase.auth.getUser();
  const safeUser = { id: user.id, email: user.email }; // 필요한 필드만 선별
  return <BoardClient user={safeUser} />;
}
```

## 5. XSS — 사용자 생성 콘텐츠(카드 제목/설명/댓글) 렌더링

React는 기본적으로 텍스트를 이스케이프하지만 `dangerouslySetInnerHTML`을 쓰거나, 마크다운을
HTML로 변환해 그대로 삽입하면 카드 제목/설명에 `<script>`나 이벤트 핸들러를 심어 다른 보드
조회 시점에 실행시킬 수 있다(저장형 XSS).

**취약한 코드**:
```tsx
function CardDescription({ description }: { description: string }) {
  return <div dangerouslySetInnerHTML={{ __html: description }} />;
}
```

**안전한 코드**:
```tsx
function CardDescription({ description }: { description: string }) {
  return <div>{description}</div>; // React가 자동으로 이스케이프
}

// 마크다운/서식이 꼭 필요하면 렌더링 직전에 sanitize
import DOMPurify from 'isomorphic-dompurify';
function CardDescriptionRich({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
}
```

## 6. SQL/쿼리 인젝션 — `.rpc()` 및 원시 쿼리

Supabase JS 클라이언트의 `.from().select()/.eq()` 체인은 파라미터화되어 안전하지만,
`.rpc()`로 호출하는 Postgres 함수 내부에서 문자열을 그대로 이어붙여 동적 SQL을 실행하면
인젝션이 가능하다.

**취약한 코드**:
```sql
create or replace function search_cards(keyword text)
returns setof cards
language plpgsql
as $$
begin
  return query execute 'select * from cards where title ilike ''%' || keyword || '%''';
  -- keyword에 '; drop table cards; -- 같은 입력이 들어가면 그대로 실행됨
end;
$$;
```

**안전한 코드**:
```sql
create or replace function search_cards(keyword text)
returns setof cards
language plpgsql
as $$
begin
  return query
    select * from cards
    where title ilike '%' || keyword || '%' -- 바인드 파라미터, 동적 SQL 조립 없음
      and exists (select 1 from boards where boards.id = cards.board_id and boards.user_id = auth.uid());
end;
$$;
```

## 7. CSRF — Server Action / 상태 변경 요청

Next.js Server Action은 POST 요청에 자동으로 Origin 검사를 하지만, 별도의 Route Handler를
쿠키 기반 세션으로만 인증하면서 `SameSite` 설정 없이 GET으로 상태를 바꾸는 엔드포인트를 만들면
CSRF에 노출된다.

점검 포인트:
- 상태를 바꾸는(삭제/수정/생성) 요청이 GET으로 구현되어 있지 않은지 (링크만 클릭해도 실행됨)
- Supabase 세션 쿠키의 `SameSite` 옵션이 `none`으로 풀려있지 않은지 (`@supabase/ssr` 기본값은
  안전하지만 커스텀 쿠키 핸들러를 쓸 때 실수하기 쉽다)

**취약한 코드**:
```ts
// app/api/boards/leave/route.ts — GET으로 상태 변경, 어디서든 <img src="..."> 로 트리거 가능
export async function GET(request: Request) {
  const supabase = await createClient();
  await supabase.from('boards').delete().eq('user_id', /* 세션에서 추출 */ userId);
  return NextResponse.json({ ok: true });
}
```

**안전한 코드**:
```ts
// app/api/boards/leave/route.ts — POST + Server Action 관례를 따름(Origin 자동 검사)
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  await supabase.from('boards').delete().eq('user_id', user.id);
  return NextResponse.json({ ok: true });
}
```

## 8. 환경변수/시크릿 관리 (Vercel)

`.env.local`이 `.gitignore`에 있는지, 커밋된 적이 없는지 확인한다(한 번 커밋되면 git
히스토리에 영구히 남으므로 rotate가 필요하다는 점도 findings에서 언급). 클라이언트 코드에
서버 전용 시크릿을 하드코딩하지 않는지도 함께 본다.

점검 포인트:
- `git log --all --full-history -- .env .env.local` 등으로 과거 커밋에 시크릿 파일이 있었는지
- 코드 안에 API 키/토큰 리터럴이 하드코딩되어 있는지 (`sk-`, `eyJ` 로 시작하는 JWT 등)
- `NEXT_PUBLIC_` 접두사가 정말 클라이언트에 노출되어도 되는 값에만 붙어 있는지

**취약한 코드**:
```ts
const supabase = createClient(
  'https://xyzcompany.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' // service_role JWT를 코드에 직접 하드코딩
);
```

**안전한 코드**:
```ts
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
```

## 9. Rate limiting / 공개 엔드포인트 남용 방지

보드 초대 링크, 회원가입, 로그인처럼 인증 없이 호출 가능한 엔드포인트는 무차별 대입이나
스크래핑에 취약하다. Vercel Edge Middleware나 Supabase Auth의 내장 rate limit만으로는
부족한 커스텀 공개 라우트(예: 초대 코드 검증)가 있다면 별도 제한이 필요하다.

**취약한 코드**:
```ts
// app/api/invite/[code]/route.ts — 제한 없이 무제한 시도 가능
export async function GET(request: Request, { params }: { params: { code: string } }) {
  const board = await findBoardByInviteCode(params.code);
  if (!board) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ board });
}
```

**안전한 코드**:
```ts
import { checkRateLimit } from '../../../lib/rateLimit'; // 예: Upstash Ratelimit 등

export async function GET(request: Request, { params }: { params: { code: string } }) {
  const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
  const { success } = await checkRateLimit(`invite:${ip}`);
  if (!success) return NextResponse.json({ error: 'too many requests' }, { status: 429 });

  const board = await findBoardByInviteCode(params.code);
  if (!board) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ board });
}
```

## 10. 드래그앤드롭 재정렬 — 다른 사람 보드로 카드 이동

카드 순서 변경(`order_index`, `status`)을 일괄 반영하는 `upsert` 계열 엔드포인트는 여러
카드를 한 번에 받기 때문에, 그중 하나라도 요청자가 소유하지 않은 `board_id`로 슬쩍
바뀌어 있으면 다른 사람의 보드로 카드를 옮기거나 다른 사람의 카드를 내 보드로 끌어올 수
있다. RLS의 `with check`이 이를 막아주지만(항목 1 참고), RLS를 우회하는 서버 코드가
있다면 이 배치 처리에서 각 항목의 `board_id` 소유권을 개별적으로 검증해야 한다.

**취약한 코드**:
```ts
// service_role로 배치 upsert하면서 각 카드의 board_id 소유권을 검증하지 않음
export async function POST(request: Request) {
  const cards = await request.json(); // [{ id, board_id, status, order_index }, ...]
  const admin = createAdminClient();
  await admin.from('cards').upsert(cards);
  return NextResponse.json({ ok: true });
}
```

**안전한 코드**:
```ts
export async function POST(request: Request) {
  const supabase = await createClient(); // anon + 세션 → RLS의 with check이 board_id 소유권을 강제
  const cards = await request.json();
  const { error } = await supabase.from('cards').upsert(cards);
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ ok: true });
}
```
이 프로젝트는 실제로 `lib/db/cardRepository.ts`의 `upsertMany`가 브라우저 `anon` 클라이언트를
그대로 쓰고 있어 이 패턴을 따르고 있다 — 새로 이런 코드를 추가할 때 `service_role`로
"편의상" 바꾸지 않았는지 확인한다.

## 11. 의존성 취약점

`package.json`/`package-lock.json` 변경이 리뷰 범위에 포함되어 있으면 `npm audit` 결과를
확인한다. Next.js, `@supabase/ssr`, `@supabase/supabase-js` 같은 핵심 패키지의 알려진
CVE(특히 인증 우회, SSRF 관련)가 있는지는 우선적으로 본다.

점검 방법:
```bash
npm audit --production
```
- HIGH/CRITICAL 등급 취약점 중 실제로 이 앱이 사용하는 코드 경로에 해당하는 것만 findings에
  올린다(사용하지 않는 하위 의존성의 이론적 취약점까지 전부 나열하면 신호 대비 잡음이 커진다).
