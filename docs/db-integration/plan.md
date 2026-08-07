# kanban-app 구현 계획서 (Plan)

- 브랜치: `db-integration`
- 작성일: 2026-08-07
- 기반 문서: [`docs/db-integration/spec.md`](./spec.md)

---

## 1. Original Tech Stack Request

> 1. database 서버는 supabase를 사용한다.
> 2. supabase mcp를 사용해서 query를 실행한다.

---

## 2. Technology Stack

기존 프론트엔드(`frontend-setup`)가 이미 Next.js App Router(15.5) + React 19 + TypeScript + Tailwind 4 + `@dnd-kit`으로 구축되어 있으므로, 이를 그대로 유지하고 백엔드/인증/DB만 Supabase로 추가한다.

| 영역 | 선택 | 근거 |
|------|------|------|
| 프레임워크 | Next.js 15 App Router (기존 유지) | 이미 프로젝트에 구성되어 있음 |
| 언어 | TypeScript (기존 유지) | 기존 컨벤션 |
| 데이터베이스 | **Supabase Postgres** | 사용자 지정 |
| 인증 | **Supabase Auth (이메일/패스워드)** | 스펙의 이메일/패스워드 로그인 요구를 그대로 커버, 비밀번호 해시·세션 발급을 Supabase가 대신 처리 (NFR-1, NFR-2) |
| 인가(권한) | **Postgres Row Level Security (RLS)** | "자신의 보드/카드만 읽기·쓰기·삭제" 규칙(G-4~G-7)을 DB 레벨에서 강제 → 앱 코드 버그와 무관하게 항상 적용됨 (NFR-3) |
| DB 클라이언트 | `@supabase/supabase-js`, `@supabase/ssr` | Next.js App Router용 공식 SSR 쿠키 연동 패키지 |
| 세션 전달 | Supabase Auth 쿠키 (httpOnly) via `@supabase/ssr` | NFR-2 |
| 스키마/쿼리 실행 | **Supabase MCP** | 사용자 지정 — 마이그레이션 SQL 작성·실행, RLS 정책 생성, 개발 중 조회 쿼리를 Supabase MCP 도구로 수행한다 |
| 스타일링 | Tailwind CSS 4 (기존 유지) | 기존 컨벤션 |
| DnD | `@dnd-kit/*` (기존 유지) | 기존 컨벤션, 순수 로직(`lib/domain`)은 재사용 |

### Supabase MCP 사용 방침

- 스키마 마이그레이션(테이블/트리거/RLS 정책 생성)은 SQL 파일로 `supabase/migrations/`에 작성하고, **Supabase MCP의 쿼리 실행 도구로 Supabase 프로젝트에 적용**한다.
- 개발·검증 단계에서 데이터 확인, RLS 정책 동작 확인(예: 다른 사용자로 조회 시도) 등의 조회성 쿼리도 Supabase MCP를 통해 실행한다.
- 이 계획서 작성 시점에는 Supabase MCP 서버가 아직 이 세션에 연결되어 있지 않다. `/sdd:implement` 진입 전에 Supabase 프로젝트 생성과 MCP 연결이 선행되어야 한다 (7. Security Considerations 및 10. Deployment Plan 참조).

---

## 3. Architecture Overview

```mermaid
flowchart LR
  subgraph Browser
    UI["React Client Components\n(BoardPage, CardDialog, ...)"]
    SBBrowser["Supabase Browser Client\n(@supabase/supabase-js)"]
  end

  subgraph "Next.js Server (App Router)"
    MW["middleware.ts\n(세션 갱신 + 라우트 보호)"]
    AuthRoutes["Route Handlers\n/auth/signup, /auth/login, /auth/logout"]
    SBServer["Supabase Server Client\n(@supabase/ssr)"]
  end

  subgraph Supabase
    Auth["Supabase Auth\n(이메일/패스워드, 세션 JWT)"]
    DB[("Postgres\nboards / cards\n+ RLS 정책")]
    Trigger["on auth.users insert\n→ handle_new_user() 트리거\n(보드 1개 자동 생성)"]
  end

  UI -->|CRUD: cards, boards 조회| SBBrowser
  SBBrowser -->|REST/PostgREST, RLS 적용| DB
  UI -->|가입/로그인/로그아웃 폼 제출| AuthRoutes
  AuthRoutes --> SBServer --> Auth
  Auth --> Trigger --> DB
  MW --> SBServer
  Browser -->|모든 요청| MW
```

- **인증**은 Next.js Route Handler(`/auth/signup`, `/auth/login`, `/auth/logout`)가 서버 측 Supabase 클라이언트를 통해 수행하고, 세션은 httpOnly 쿠키로 브라우저에 저장된다 (`@supabase/ssr`).
- **인가**는 애플리케이션 코드가 아니라 **Postgres RLS 정책**이 모든 쿼리마다 강제한다. 즉 브라우저의 Supabase 클라이언트가 직접 `cards`/`boards` 테이블에 쿼리를 보내더라도, 로그인한 사용자의 JWT(`auth.uid()`)와 일치하지 않는 행은 DB가 반환·수정·삭제를 거부한다. 이는 NFR-3("클라이언트를 신뢰하지 않는다")를 애플리케이션 레이어가 아닌 DB 레이어에서 만족시키는 방식이다.
- **보드 자동 생성**은 `auth.users` 삽입 시 실행되는 `SECURITY DEFINER` 트리거 함수가 담당한다. 사용자 코드 경로가 아니라 DB 트리거이므로 "보드 생성 API가 없다"(FR-11)와 "정확히 1개"(FR-10)를 원자적으로 보장한다.
- **라우트 보호**는 `middleware.ts`가 모든 요청에서 Supabase 세션을 검사해, 미인증 사용자가 보드 화면에 접근하면 `/login`으로 리다이렉트한다 (FR-9).
- 기존 순수 도메인 로직(`lib/domain/move.ts`, `reducer.ts`의 상태 전이 계산)은 그대로 재사용한다. 드롭 결과 계산은 클라이언트에서 즉시 수행(낙관적 갱신)하고, 변경된 카드만 Supabase에 반영한다.

---

## 4. Data Models

### 4.1 `auth.users` (Supabase 관리)

Supabase Auth가 관리하는 테이블. `id`(uuid), `email`, 해시된 비밀번호 등을 포함하며 애플리케이션이 직접 스키마를 정의하지 않는다.

### 4.2 `public.boards`

| 컬럼 | 타입 | 제약 |
|------|------|------|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `user_id` | `uuid` | `not null`, `unique`, `references auth.users(id) on delete cascade` — **unique 제약이 "사용자당 보드 1개"(FR-10)를 DB 레벨에서 강제** |
| `name` | `text` | `not null default '내 보드'` |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()` |

### 4.3 `public.cards`

| 컬럼 | 타입 | 제약 |
|------|------|------|
| `id` | `uuid` | PK, `default gen_random_uuid()` |
| `board_id` | `uuid` | `not null`, `references public.boards(id) on delete cascade` |
| `title` | `text` | `not null`, `check (char_length(trim(title)) between 1 and 100)` (spec FR-20 → frontend-setup FR-7 승계) |
| `description` | `text` | `not null default ''`, `check (char_length(description) <= 2000)` (frontend-setup FR-8) |
| `due_date` | `date` | nullable (frontend-setup FR-9) |
| `status` | `text` | `not null`, `check (status in ('todo','in_progress','done'))` |
| `order_index` | `integer` | `not null` — Postgres 예약어 회피를 위해 `order` 대신 `order_index` 사용 |
| `created_at` | `timestamptz` | `not null default now()` |
| `updated_at` | `timestamptz` | `not null default now()`, 트리거로 갱신 |

인덱스: `(board_id, status, order_index)` — 컬럼별 카드 목록 조회·정렬 최적화.

### 4.4 트리거

- `handle_new_user()` (`SECURITY DEFINER`, `auth.users` **AFTER INSERT**): `insert into public.boards (user_id) values (new.id);`
- `set_updated_at()` (`BEFORE UPDATE` on `boards`, `cards`): `updated_at = now()`.

### 4.5 Row Level Security

두 테이블 모두 `alter table ... enable row level security;` 적용.

**`boards`**

| 정책 | 조건 |
|------|------|
| `SELECT` | `user_id = auth.uid()` |
| `UPDATE` | `user_id = auth.uid()` (이름 변경 등 향후 확장 대비, 이번 범위에서 UI는 없음) |
| `INSERT`/`DELETE` | **정책 없음 → 기본 거부.** 클라이언트(anon/authenticated role)는 보드를 생성·삭제할 수 없다 (FR-11, FR-12). 유일한 삽입 경로는 `SECURITY DEFINER` 트리거뿐이다 |

**`cards`**

| 정책 | 조건 |
|------|------|
| `SELECT` | `exists (select 1 from boards where boards.id = cards.board_id and boards.user_id = auth.uid())` |
| `INSERT` | `WITH CHECK` 동일 조건 — 다른 사용자의 `board_id`로 삽입 시도 시 거부 (FR-15) |
| `UPDATE` | `USING`/`WITH CHECK` 동일 조건 — 소유 카드만 수정 가능, 수정 후에도 소유권이 유지되어야 함 (FR-16, FR-19) |
| `DELETE` | 동일 조건 (FR-17) |

이 정책들이 스펙 5.3절(FR-14~FR-19)과 성공 기준 SC-8~SC-11을 그대로 구현한다.

---

## 5. API Design

애플리케이션 전용 REST API를 새로 만들지 않고, **Supabase PostgREST(자동 생성 API) + RLS**를 카드/보드 데이터 접근에 사용한다. 인증 관련 동작만 Next.js Route Handler로 감싼다(쿠키 기반 세션을 서버에서 설정해야 하므로).

### 5.1 인증 Route Handlers

| 경로 | 메서드 | 설명 |
|------|--------|------|
| `/auth/signup` | `POST` | `{ email, password }` → `supabase.auth.signUp()`. 이메일 형식(FR-1)·비밀번호 최소 8자(FR-2)는 요청 처리 전에 zod로 검증. 성공 시 `auth.users` 삽입 → 트리거로 `boards` 1건 자동 생성(FR-4) |
| `/auth/login` | `POST` | `{ email, password }` → `supabase.auth.signInWithPassword()`. 실패 시 Supabase가 반환하는 세부 사유를 그대로 노출하지 않고 통일된 메시지로 매핑(FR-6) |
| `/auth/logout` | `POST` | `supabase.auth.signOut()` → 세션 쿠키 무효화(FR-7) |

이메일 중복(FR-3)은 Supabase Auth가 `auth.users.email` unique 제약으로 자체 처리하며, Route Handler는 해당 오류를 사용자 메시지로 변환한다.

### 5.2 데이터 접근 (Supabase 클라이언트, PostgREST 경유)

클라이언트 컴포넌트에서 `@supabase/supabase-js` 브라우저 클라이언트로 직접 호출한다. 모든 요청에 세션 쿠키의 JWT가 실려 RLS가 적용되므로, 별도 인증 미들웨어 없이도 미인증 요청은 빈 결과 또는 오류로 귀결된다(NFR-4는 "RLS를 통과하지 않은 요청은 불가능"으로 충족).

| 동작 | 호출 |
|------|------|
| 내 보드 조회 | `supabase.from('boards').select('*').single()` — RLS로 자신의 1건만 반환 |
| 카드 목록 조회 | `supabase.from('cards').select('*').eq('board_id', boardId).order('status').order('order_index')` |
| 카드 생성 | `supabase.from('cards').insert({ board_id, title, description, due_date, status, order_index })` |
| 카드 수정 | `supabase.from('cards').update({ ... }).eq('id', cardId)` |
| 카드 삭제 | `supabase.from('cards').delete().eq('id', cardId)` |
| 카드 이동(드롭) | 영향받는 카드들(최대 2개 컬럼)의 `status`/`order_index`를 계산 후 `upsert` 또는 개별 `update` 배치 호출 |

### 5.3 라우트 보호

`middleware.ts`가 `@supabase/ssr`의 `createServerClient`로 세션을 읽어, 보드 화면(`/`) 접근 시 세션이 없으면 `/login`으로 리다이렉트하고, `/login`·`/signup` 접근 시 이미 로그인 상태면 `/`로 리다이렉트한다.

---

## 6. Component Structure

```
app/
  layout.tsx                # 변경 없음
  page.tsx                  # 인증된 사용자의 보드 화면 (기존 KanbanProvider 대체)
  login/page.tsx             # 신규: 로그인 폼
  signup/page.tsx            # 신규: 회원가입 폼
  auth/
    signup/route.ts          # 신규: Route Handler
    login/route.ts           # 신규: Route Handler
    logout/route.ts          # 신규: Route Handler
  middleware.ts               # 신규: 세션 검사·라우트 보호

components/
  auth/                       # 신규
    LoginForm.tsx
    SignupForm.tsx
    LogoutButton.tsx
  board/                      # 기존 유지 (BoardPage, KanbanBoard, Column, CardItem, ...)
    KanbanContext.tsx         # 변경: LocalStorageRepository → SupabaseKanbanRepository로 교체
  card/                       # 기존 유지 (CardDialog, DeleteCardDialog)
  system/                     # 기존 유지 (ConfirmDialog, LiveRegion, StorageAlert)

lib/
  domain/                     # 기존 유지 — 순수 함수(move, reducer 계산, 검증)는 그대로 재사용
  storage/                    # 폐기 대상 — localStorage.ts, migrations.ts 등은 db-integration 완료 후 제거
  supabase/                   # 신규
    client.ts                 # 브라우저용 Supabase 클라이언트 팩토리
    server.ts                 # 서버(Route Handler/middleware)용 Supabase 클라이언트 팩토리
  db/                         # 신규 — Supabase 기반 리포지토리(카드/보드 CRUD 래퍼)
    boardRepository.ts
    cardRepository.ts

supabase/
  migrations/                 # 신규 — SQL 마이그레이션(테이블, 트리거, RLS 정책), Supabase MCP로 적용
```

`components/board/*`, `components/card/*`, `lib/domain/*`(카드 검증, 마감일 배지, DnD 상태 계산)는 이전 명세의 요구사항(FR-20~FR-22)에 따라 그대로 재사용하고, 데이터 출처만 `localStorage`에서 Supabase로 교체한다.

---

## 7. State Management

- **클라이언트 상태**: 기존 `KanbanContext`의 리듀서(`kanbanReducer`) 구조를 유지하되, `dispatch` 이후의 영속화 지점(`repositoryRef.current.save(next)`)을 통짜 `KanbanState` 저장에서 **변경분만 Supabase에 반영하는 방식**으로 바꾼다. 예: `CARD_MOVE`는 `applyMove()`가 계산한 변경된 카드들만 골라 `cardRepository.updateMany()`를 호출한다.
- **낙관적 갱신 유지**: 이전 명세 NFR-4·FR-22에 따라 드래그 중에는 네트워크 요청을 보내지 않고, 드롭 확정 시 1회만 Supabase에 반영한다. 서버 요청이 실패하면 로컬 상태를 이전 값으로 롤백하고 `StorageAlert`(기존 컴포넌트 재사용)로 실패를 알린다.
- **초기 로딩**: 마운트 시 `boardRepository.getMyBoard()` → `cardRepository.listByBoard(boardId)` 순으로 조회해 `KanbanState`를 구성한다(로컬 스키마 형태는 그대로 유지해 `lib/domain`의 기존 selector·reducer 재사용).
- **인증 상태**: 별도의 경량 `AuthContext` 또는 Server Component에서 세션을 조회해 로그인 여부를 하위 트리에 전달한다. 인가는 클라이언트 상태가 아니라 RLS가 최종 결정하므로, 클라이언트의 인증 상태는 UX(리다이렉트, 로그인 폼 표시) 목적에 한정한다(NFR-3).
- **다중 탭 동기화**: 기존 `storage` 이벤트 기반 로직(localStorage 전용)은 제거하고, 필요 시 Supabase Realtime 구독으로 대체할 수 있으나 **이번 범위 밖**(스펙에 명시되지 않음)이므로 탭 간 실시간 동기화는 구현하지 않는다. 새로고침 시 최신 상태를 다시 가져오는 것으로 충분하다.

---

## 8. Security Considerations

| 항목 | 대응 | 관련 요구사항 |
|------|------|----------------|
| 비밀번호 저장 | Supabase Auth가 자체적으로 안전한 해시(bcrypt 계열)로 저장, 애플리케이션은 평문을 절대 다루지 않고 즉시 Supabase SDK에 위임 | NFR-1 |
| 세션 전달 | `@supabase/ssr`을 통한 httpOnly, secure 쿠키. 클라이언트 JS에서 세션 토큰에 직접 접근하지 않음 | NFR-2 |
| 인가(권한 분리) | 모든 `boards`/`cards` 접근을 Postgres RLS로 강제 — 애플리케이션 버그나 API 우회 시도와 무관하게 DB가 최종 방어선 | NFR-3, FR-14~FR-19 |
| 라우트 보호 | `middleware.ts`가 미인증 요청을 화면단에서 차단(UX 보조), 실제 데이터 보호는 RLS가 담당 | FR-9 |
| SQL Injection | PostgREST/Supabase SDK가 파라미터 바인딩을 사용하므로 원시 문자열 결합 쿼리를 작성하지 않는다. Supabase MCP로 실행하는 마이그레이션 SQL도 리터럴 삽입 없이 스키마 정의 목적에 한정 | NFR-5 |
| 오류 노출 | Route Handler에서 Supabase 원본 오류 메시지를 그대로 클라이언트에 전달하지 않고, 정의된 사용자 메시지로 매핑 | NFR-6, FR-6 |
| 서비스 키 관리 | `SUPABASE_SERVICE_ROLE_KEY`(RLS 우회 가능한 키)는 서버 환경변수로만 보관하고 브라우저 번들에 절대 포함하지 않는다. 이번 설계에서는 트리거가 DB 내부에서 동작하므로 애플리케이션 코드가 서비스 키를 사용할 필요가 없다 — 필요해지기 전까지는 발급/보관하지 않는다 | NFR-2, NFR-3 |
| 계정 삭제 정책 | `boards.user_id`에 `on delete cascade`, `cards.board_id`에 `on delete cascade` → 사용자가 삭제되면 보드·카드가 함께 정리됨 | NFR-8 |

---

## 9. Testing Strategy

| 계층 | 방법 |
|------|------|
| 도메인 순수 함수 (`lib/domain/*`) | 기존과 동일하게 Vitest(또는 프로젝트에 맞는 러너)로 단위 테스트 유지 — DB와 무관하므로 변경 없음 |
| RLS 정책 | Supabase MCP로 로컬/개발 프로젝트에 마이그레이션 적용 후, **서로 다른 두 테스트 계정**으로 로그인한 클라이언트를 만들어 상대방의 `board_id`/`card_id`로 조회·수정·삭제를 시도해 거부되는지 검증 (SC-9, SC-10, SC-11에 대응하는 통합 테스트) |
| 트리거 검증 | 신규 사용자 가입 후 `boards` 테이블에 정확히 1건이 생성되는지, 두 번째 보드를 수동 삽입 시도하면 RLS/제약에 의해 거부되는지 확인 (SC-2, FR-10) |
| 인증 흐름 | 회원가입 → 로그인 → 로그아웃 → 로그아웃 후 API 재호출 시 거부 흐름을 E2E로 검증 (SC-1, SC-5) |
| E2E (선택) | Playwright 등으로 로그인 → 카드 CRUD → 새로고침 후 유지 확인까지 이전 명세의 DnD/접근성 시나리오에 인증 단계를 추가해 재실행 |

테스트용 Supabase 프로젝트(또는 로컬 Supabase 스택)를 별도로 두어 운영 데이터와 분리하고, 마이그레이션 스크립트는 개발/스테이징/운영 환경에 동일하게 재적용 가능하도록 `supabase/migrations/`에 순번을 매겨 관리한다.

---

## 10. Deployment Plan

1. Supabase 프로젝트를 생성하고, `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`를 확보한다.
2. Supabase MCP를 이 환경에 연결한다(사용자 요구사항 #2). 연결 전에는 마이그레이션 적용·조회 쿼리 실행이 불가능하므로 `/sdd:implement` 착수 전 선행 조건으로 둔다.
3. `supabase/migrations/`에 스키마·트리거·RLS 정책 SQL을 작성하고, Supabase MCP로 순서대로 적용한다.
4. Next.js 환경변수(`.env.local`, 배포 환경 시크릿)에 Supabase URL/anon key를 설정한다. 서비스 키는 (필요 시에만) 별도 관리하며 클라이언트 번들에 노출하지 않는다.
5. 기존 `npm run verify`(typecheck → lint → build) 파이프라인은 그대로 유지하고 통과를 배포 게이트로 삼는다.
6. `lib/storage/*`(localStorage 구현)와 관련 마이그레이션 코드는 Supabase 전환이 끝나고 회귀 테스트가 통과한 뒤 제거한다.

---

## 11. Dependencies

### 추가

| 패키지 | 용도 |
|--------|------|
| `@supabase/supabase-js` | Supabase 클라이언트(인증, PostgREST 쿼리) |
| `@supabase/ssr` | Next.js App Router용 쿠키 기반 서버/미들웨어 세션 처리 |

### 유지 (기존)

`next`, `react`, `react-dom`, `@dnd-kit/*`, `zod`(회원가입/로그인 입력 검증에도 재사용), `tailwindcss` 및 기존 devDependencies는 그대로 유지한다.

### 제거 예정 (구현 완료 후)

`lib/storage/*`에서만 쓰이던 `localStorage` 전용 코드는 패키지 의존성이 아니므로 별도 제거 대상 패키지는 없다. 다만 관련 소스 파일(`lib/storage/localStorage.ts`, `migrations.ts`, `schema.ts` 등)은 Supabase 전환 완료 후 삭제 대상이다.

---

## 다음 단계

이 계획을 실행 가능한 작업 단위로 쪼갠다.

```bash
/sdd:tasks
```
