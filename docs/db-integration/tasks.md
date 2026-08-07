# kanban-app 태스크 분해 (Tasks)

- 브랜치: `db-integration`
- 작성일: 2026-08-07
- 기준 문서: [spec.md](./spec.md), [plan.md](./plan.md)
- 상태: 초안 (승인 대기)

---

## 범위 안내

- 이번 분해는 `localStorage` 기반 단일 사용자 앱을 **Supabase 인증 + Postgres RLS 기반 다중 사용자 앱**으로 전환하는 작업을 다룬다.
- **선행 조건**: Supabase 프로젝트 생성과 **Supabase MCP 연결**이 T-001~T-002에서 완료되어야 이후 스키마·RLS 작업(T-003~T-010)을 진행할 수 있다. 현재 세션에는 Supabase MCP가 연결되어 있지 않다.
- 기존 순수 도메인 로직(`lib/domain/*`)과 보드/카드 UI 컴포넌트는 재사용하며, 영속화 계층만 교체한다.
- 자동화 테스트 러너(Vitest/Playwright) 도입은 이전 브랜치와 마찬가지로 이번 범위에서 선택(Optional)으로 두되, **RLS 정책 검증(T-031~T-033)은 보안 경계를 직접 확인하는 작업이므로 필수**로 분류한다.

---

## Task Group 1 — Supabase 환경 준비

**복잡도: Low**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-001 | Supabase 프로젝트 생성 후 `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` 확보, `.env.local`에 설정하고 `.gitignore`에 포함 확인 | 앱이 Supabase에 접속할 수 있는 자격 정보를 확보하고, 키가 저장소에 커밋되지 않도록 한다 (plan §10) | Yes |
| T-002 | Supabase MCP 서버 연결 및 동작 확인(간단한 조회 쿼리 실행) | 사용자 요구사항 #2에 따라 이후 모든 마이그레이션·검증 쿼리를 MCP로 실행할 수 있는 상태를 만든다 | Yes |
| T-003 | `@supabase/supabase-js`, `@supabase/ssr` 설치 및 버전 고정(캐럿 제거), `package-lock.json` 갱신 | 인증·쿼리·쿠키 세션 처리에 필요한 의존성을 확보한다 (plan §11) | Yes |
| T-004 | `supabase/migrations/` 디렉터리 생성 및 마이그레이션 파일 명명 규칙(순번 접두) 확정 | 스키마 변경 이력을 재적용 가능한 형태로 관리한다 (plan §10) | Yes |

---

## Task Group 2 — 데이터베이스 스키마

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-005 | `boards` 테이블 마이그레이션 작성: `id`, `user_id`(**unique**, `references auth.users(id) on delete cascade`), `name`, `created_at`, `updated_at` | "사용자당 보드 정확히 1개"(FR-10)를 unique 제약으로 DB 레벨에서 강제하고, 계정 삭제 시 cascade 정리를 보장한다(NFR-8) | Yes |
| T-006 | `cards` 테이블 마이그레이션 작성: `id`, `board_id`(cascade), `title`(1~100자 check), `description`(2000자 check), `due_date`, `status`(3값 check), `order_index`, 타임스탬프 | 카드 필드와 유효성 규칙(FR-20 → frontend-setup FR-6~9)을 스키마 제약으로 이관한다 | Yes |
| T-007 | `cards(board_id, status, order_index)` 복합 인덱스 생성 | 컬럼별 카드 목록 조회·정렬 성능을 확보한다 (plan §4.3) | Yes |
| T-008 | `set_updated_at()` 트리거 함수 작성 및 `boards`/`cards`의 BEFORE UPDATE에 연결 | `updated_at` 갱신을 DB가 일관되게 보장한다(frontend-setup FR-11 승계) | Yes |
| T-009 | `handle_new_user()` 트리거 함수(`SECURITY DEFINER`) 작성 및 `auth.users` AFTER INSERT에 연결 — 신규 사용자마다 `boards` 1건 삽입 | 회원가입 시 보드 1개 자동 생성(FR-4, FR-11)을 애플리케이션 코드 경로가 아닌 DB 트리거로 원자적으로 보장한다 | Yes |
| T-010 | 위 마이그레이션들을 **Supabase MCP로 순서대로 적용**하고 테이블·트리거 생성 결과를 조회로 확인 | 스키마가 실제 Supabase 프로젝트에 반영되었음을 검증한다 (사용자 요구사항 #2) | Yes |

---

## Task Group 3 — Row Level Security 정책

**복잡도: High**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-011 | `boards`, `cards` 테이블에 `enable row level security` 적용 | 정책이 없는 한 모든 접근이 거부되는 기본 차단 상태를 만든다(NFR-3) | Yes |
| T-012 | `boards` SELECT 정책 생성: `user_id = auth.uid()` | 사용자가 자신의 보드만 조회할 수 있게 한다(FR-14의 전제) | Yes |
| T-013 | `boards` UPDATE 정책 생성: `user_id = auth.uid()` (USING + WITH CHECK) | 보드 이름 변경 등 향후 쓰기 경로에서도 소유권을 강제한다 | No |
| T-014 | `boards`에 INSERT/DELETE 정책을 **의도적으로 생성하지 않음**을 마이그레이션 주석으로 명시 | 클라이언트가 보드를 추가 생성하거나 삭제할 경로 자체를 차단한다(FR-11, FR-12) | Yes |
| T-015 | `cards` SELECT 정책 생성: 소유 보드에 속한 카드만 (`exists (... boards.user_id = auth.uid())`) | 타 사용자 카드 조회를 DB가 거부하게 한다(FR-14, FR-18, SC-8, SC-9) | Yes |
| T-016 | `cards` INSERT 정책 생성 (WITH CHECK: 소유 보드) | 다른 사용자의 `board_id`를 지정한 카드 생성을 거부한다(FR-15, SC-11) | Yes |
| T-017 | `cards` UPDATE 정책 생성 (USING + WITH CHECK: 소유 보드) | 소유 카드만 수정 가능하게 하고, 수정 후에도 소유권이 유지되도록 강제한다(FR-16, FR-19, SC-10) | Yes |
| T-018 | `cards` DELETE 정책 생성 (USING: 소유 보드) | 소유 카드만 삭제 가능하게 한다(FR-17, SC-10) | Yes |
| T-019 | 위 RLS 정책들을 **Supabase MCP로 적용**하고 `pg_policies` 조회로 정책 목록을 확인 | 의도한 정책만 정확히 존재하는지(누락·과다 없이) 검증한다 | Yes |

---

## Task Group 4 — Supabase 클라이언트 & 세션

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-020 | `lib/supabase/client.ts` 작성: 브라우저용 클라이언트 팩토리(`createBrowserClient`) | 클라이언트 컴포넌트에서 세션 쿠키를 실은 쿼리를 보낼 수 있게 한다 (plan §6) | Yes |
| T-021 | `lib/supabase/server.ts` 작성: 서버(Route Handler/미들웨어)용 클라이언트 팩토리(`createServerClient` + 쿠키 어댑터) | 서버에서 httpOnly 쿠키 기반 세션을 읽고 쓸 수 있게 한다(NFR-2) | Yes |
| T-022 | `middleware.ts` 작성: 요청마다 세션 갱신, 미인증 시 `/login` 리다이렉트, 인증 상태에서 `/login`·`/signup` 접근 시 `/`로 리다이렉트 | 미인증 사용자의 화면 접근을 차단한다(FR-9, SC-6). 단 실제 데이터 보호는 RLS가 담당함을 주석으로 명시(NFR-3) | Yes |
| T-023 | 생성된 DB 스키마로부터 TypeScript 타입 정의 확보(Supabase 타입 생성 또는 수동 정의) 후 `lib/supabase/types.ts`에 배치 | 쿼리 결과에 타입 안전성을 부여해 컬럼명 오타를 컴파일 타임에 잡는다 | No |

---

## Task Group 5 — 인증 기능

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-024 | zod 스키마 작성: 이메일 형식 검증 + 비밀번호 최소 8자 (`lib/auth/schema.ts`) | 서버·클라이언트 양쪽에서 동일한 입력 규칙을 공유한다(FR-1, FR-2) | Yes |
| T-025 | `app/auth/signup/route.ts` 작성: 입력 검증 → `supabase.auth.signUp()` → 중복 이메일 오류를 사용자 메시지로 매핑 | 회원가입 경로를 제공하고 이메일 중복을 명확히 안내한다(FR-1~FR-4, SC-1, SC-3) | Yes |
| T-026 | `app/auth/login/route.ts` 작성: `signInWithPassword()` → 실패 사유를 구분하지 않는 통일 메시지 반환 | 로그인을 제공하면서 계정 존재 여부가 유출되지 않게 한다(FR-5, FR-6, SC-4) | Yes |
| T-027 | `app/auth/logout/route.ts` 작성: `signOut()` 후 세션 쿠키 무효화 및 `/login` 리다이렉트 | 로그아웃과 세션 즉시 무효화를 보장한다(FR-7, SC-5) | Yes |
| T-028 | Route Handler 공통 오류 매핑 유틸 작성: Supabase 원본 오류·스택을 노출하지 않고 정의된 메시지로 변환 | 내부 구조 노출을 방지한다(NFR-6) | Yes |
| T-029 | `app/signup/page.tsx` + `components/auth/SignupForm.tsx` 구현 (에러 표시, 접근성 있는 라벨·에러 연결) | 회원가입 UI를 제공한다(US-1, US-9) | Yes |
| T-030 | `app/login/page.tsx` + `components/auth/LoginForm.tsx` 구현 | 로그인 UI를 제공한다(US-2, US-10) | Yes |
| T-031 | `components/auth/LogoutButton.tsx` 구현 및 보드 화면 헤더에 배치(사용자 이메일 표시 포함) | 로그아웃 진입점을 제공한다(US-3) | Yes |

---

## Task Group 6 — 데이터 접근 계층 교체

**복잡도: High**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-032 | `lib/db/boardRepository.ts` 작성: `getMyBoard()` (RLS로 자동 필터되는 단건 조회) | 로그인 사용자의 보드를 가져오는 단일 진입점을 만든다(FR-14) | Yes |
| T-033 | `lib/db/cardRepository.ts` 작성: `listByBoard()`, `create()`, `update()`, `remove()`, `updateMany()` | 카드 CRUD와 이동 시 배치 갱신을 담당하는 저장소를 만든다(FR-14~FR-17) | Yes |
| T-034 | DB row(snake_case, `order_index`, `due_date`) ↔ 도메인 타입(camelCase, `order`, `dueDate`) 매핑 함수 작성 | 기존 `lib/domain/*` 순수 로직을 수정 없이 재사용할 수 있게 경계에서 변환한다 (plan §6) | Yes |
| T-035 | `KanbanContext` 개편: 초기 로딩을 `getMyBoard()` → `listByBoard()` 순 조회로 교체하고 `LocalStorageRepository` 의존 제거 | 데이터 출처를 localStorage에서 Supabase로 전환한다(NFR-9) | Yes |
| T-036 | `dispatch` 영속화 경로 개편: 통짜 state 저장 대신 액션별 변경분만 Supabase에 반영(`CARD_CREATE`/`UPDATE`/`DELETE`/`MOVE`) | 전체 상태 덮어쓰기 방식은 다중 사용자 환경에 부적합하므로 변경분 단위 반영으로 바꾼다 (plan §7) | Yes |
| T-037 | `CARD_MOVE` 반영 로직: `applyMove()` 결과에서 변경된 카드만 추려 `status`/`order_index` 배치 업데이트, 드래그 중 네트워크 요청 없음 | 드롭 확정 시 1회만 서버에 반영한다(FR-21, frontend-setup NFR-4, SC-22 승계) | Yes |
| T-038 | 서버 요청 실패 시 롤백 처리: 이전 상태 복원 + 기존 `StorageAlert` 컴포넌트를 네트워크 오류 안내용으로 재사용 | 화면 상태와 서버 상태의 불일치를 방지한다(FR-22) | Yes |
| T-039 | 다중 탭 `storage` 이벤트 구독 로직 제거 | localStorage 전용 메커니즘으로, Supabase 전환 후 무의미하다 (plan §7) | Yes |

---

## Task Group 7 — UI 조정 (단일 보드 모델)

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-040 | 보드 생성·전환·삭제 UI 제거: `BoardToolbar`의 보드 선택/추가/삭제 요소와 `BoardNameDialog` 정리 | 사용자당 보드 1개 모델에 맞춰 존재할 수 없는 조작 경로를 없앤다(FR-13, SC-13) | Yes |
| T-041 | `reducer.ts`에서 `BOARD_CREATE`/`BOARD_DELETE`/`BOARD_SELECT` 액션 및 `lib/domain/boards.ts`의 `canDeleteBoard` 제거 | 폐기된 다중 보드 로직을 코드에서 완전히 걷어내 잘못된 경로가 남지 않게 한다(FR-13) | Yes |
| T-042 | `KanbanState`에서 `boards: Board[]` / `activeBoardId` 구조를 단일 `board: Board`로 축소 | 데이터 모델을 스펙의 1:1 관계와 일치시킨다(FR-10, NFR-7) | Yes |
| T-043 | 인증 로딩·미인증 상태의 화면 처리(스켈레톤 또는 리다이렉트 대기 UI) | 세션 확인 중 깜빡임이나 빈 화면 노출을 방지한다 | No |
| T-044 | `app/page.tsx`를 인증 확인 후 보드를 렌더하도록 조정 | 로그인한 사용자만 보드 화면에 도달하게 한다(FR-9) | Yes |

---

## Task Group 8 — 정리 및 검증

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-045 | **RLS 격리 검증(Supabase MCP)**: 테스트 계정 2개 생성 후, A 세션으로 B의 `card_id` 조회·수정·삭제를 시도해 모두 거부되고 B의 데이터가 변경되지 않음을 확인 | 스펙의 핵심 보안 요구를 실제로 검증한다(SC-9, SC-10, G-7) | Yes |
| T-046 | **보드 생성 제약 검증(Supabase MCP)**: 신규 가입 시 보드가 정확히 1건 생성되는지, 클라이언트 권한으로 두 번째 보드 삽입을 시도하면 거부되는지 확인 | 1:1 관계와 보드 생성 차단이 실제로 작동함을 확인한다(SC-2, SC-14, FR-10, FR-11) | Yes |
| T-047 | **교차 보드 삽입 검증(Supabase MCP)**: A 세션으로 B의 `board_id`를 지정한 카드 생성 시도가 거부되는지 확인 | FR-15와 SC-11을 검증한다 | Yes |
| T-048 | **비밀번호 저장 형태 확인(Supabase MCP)**: `auth.users`의 비밀번호 컬럼이 평문이 아닌 해시임을 조회로 확인 | SC-7, NFR-1을 확인한다 | Yes |
| T-049 | 인증 흐름 수동 E2E 확인: 가입 → 보드 접근 → 로그아웃 → 이전 세션으로 접근 시 거부 → 재로그인 후 데이터 유지 | SC-1, SC-5, SC-6, SC-12를 확인한다 | Yes |
| T-050 | 기존 DnD·카드 CRUD 회귀 확인: 컬럼 간 이동, 컬럼 내 재정렬, 제자리 드롭 no-op, 새로고침 후 위치 유지 | Supabase 전환으로 기존 동작이 깨지지 않았음을 확인한다(FR-21, FR-22) | Yes |
| T-051 | `lib/storage/*`(localStorage 구현, 스키마, 마이그레이션) 및 관련 미사용 코드 삭제 | 전환 완료 후 죽은 코드를 제거해 데이터 경로를 하나로 유지한다 (plan §10) | Yes |
| T-052 | `npm run verify`(typecheck → lint → build) 통과 확인 | 배포 게이트를 만족시킨다 (plan §10) | Yes |
| T-053 | 자동화 테스트 도입(Vitest 단위 + Playwright E2E + RLS 통합 테스트) | 수동 검증(T-045~T-050)을 회귀 방지 가능한 자동 테스트로 대체한다 (plan §9) | No |

---

## 다음 단계

작업을 그룹 단위로(또는 한 번에) 구현한다.

```bash
/sdd:implement
```
