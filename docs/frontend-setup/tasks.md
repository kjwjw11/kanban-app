# kanban-app 태스크 분해 (Tasks)

- 브랜치: `frontend-setup`
- 작성일: 2026-08-06
- 기준 문서: [spec.md](./spec.md), [plan.md](./plan.md)
- 상태: 초안 (승인 대기)

---

## 범위 안내

사용자 요청에 따라 **이번 태스크 분해에서는 테스트 코드 작성 작업을 포함하지 않는다.** `plan.md`의 §9(Testing Strategy)에 정의된 Vitest 단위/컴포넌트 테스트, Playwright E2E, axe 접근성 자동 검사, 테스트 러너 설치(devDependencies의 `vitest`, `@testing-library/*`, `@playwright/test`, `@axe-core/playwright` 등)는 모두 제외했다.

이로 인해 아래 항목은 **이번 태스크 완료만으로는 자동화 검증되지 않는다** — 구현은 하되, 검증은 수동 확인 또는 향후 별도 `/sdd:tasks` 실행으로 다뤄야 한다: NFR-20, NFR-22, SC-9, SC-17~24.

---

## Task Group 1 — 프로젝트 스캐폴딩

**복잡도: Low**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-001 | Next.js 15.5.22 + TypeScript 5.9.3 + Tailwind CSS 4.3.3 프로젝트 초기화 (App Router) | 명세가 요구하는 기술 스택으로 프로젝트 뼈대를 만든다 | Yes |
| T-002 | ESLint(flat config) + Prettier(+ `prettier-plugin-tailwindcss`) 설정, `react/no-danger` 규칙 error로 설정 | 코드 품질 기준선을 마련하고 XSS 위험 패턴(NFR-18)을 정적으로 차단한다 | Yes |
| T-003 | 디렉터리 구조 생성: `app/`, `components/board`, `components/card`, `components/system`, `lib/domain`, `lib/storage`, `lib/a11y` | plan.md §6.1의 계층 분리를 코드 구조로 반영해 이후 작업의 배치 기준을 만든다 | Yes |
| T-004 | `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `@dnd-kit/modifiers@9.0.0`, `@dnd-kit/utilities@3.2.2`, `zod@4.4.3` 설치 및 버전 고정(캐럿 제거), `package-lock.json` 커밋 | DnD와 스키마 검증에 필요한 의존성을 지정된 안정 버전으로 확보한다 | Yes |
| T-005 | `next.config.ts`에 `output: 'export'` 설정 + 보안 헤더(`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) 추가 | 서버 런타임 비의존을 빌드 단계에서 강제하고(FR/NFR 제약), 클릭재킹을 방어한다 | Yes |

---

## Task Group 2 — 도메인 계층 (순수 함수)

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-006 | `lib/domain/types.ts` 작성: `Status`, `STATUS_LABEL`, `Board`, `Card`, `KanbanState` 타입 정의 | 모든 계층이 공유할 도메인 타입의 단일 출처를 만든다 | Yes |
| T-007 | `lib/domain/move.ts` 작성: `resolveDrop()`, `applyMove()` 구현 (제자리 드롭 시 `null` 반환, 컬럼 간/컬럼 내 order 재계산) | 드롭 위치 → 상태·순서 계산을 UI로부터 분리한다(FR-19~22, NFR-20) | Yes |
| T-008 | `lib/domain/cards.ts` 작성: `createCard`, `updateCard`, `validateCardInput` (제목 1~100자 trim 검증, 설명 2000자 제한) | 카드 CRUD의 유효성 검사와 생성/수정 로직을 순수 함수로 제공한다(FR-6~13) | Yes |
| T-009 | `lib/domain/boards.ts` 작성: `createBoard`, `renameBoard`, `canDeleteBoard` (최소 1개 보드 유지 규칙 포함) | 보드 CRUD 규칙과 마지막 보드 삭제 방지 로직을 캡슐화한다(FR-32~36) | Yes |
| T-010 | `lib/domain/dueDate.ts` 작성: `classifyDueDate()` (지남/오늘·임박/여유 판정, `done` 카드 예외) | 마감일 상태 판정을 UI와 분리된 순수 함수로 제공한다(FR-40~42) | Yes |
| T-011 | `lib/domain/selectors.ts` 작성: `selectColumnCards`, `selectCounts` | 평평한 카드 배열에서 컬럼별 뷰 모델과 카드 수를 파생시키는 조회 로직을 분리한다(FR-3) | Yes |
| T-012 | `lib/domain/reducer.ts` 작성: `Action` 유니온과 `kanbanReducer` 구현 (`CARD_CREATE/UPDATE/DELETE/MOVE`, `BOARD_CREATE/RENAME/DELETE/SELECT`, `HYDRATE`, `RESET`) | 모든 상태 전이를 하나의 순수 리듀서로 집약해 UI가 계산하지 않게 한다 | Yes |

---

## Task Group 3 — 저장소 계층

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-013 | `lib/storage/repository.ts` 작성: `KanbanRepository` 인터페이스, `LoadResult`/`SaveResult` 판별 유니온 정의 | 백엔드 교체를 대비한 저장소 경계를 API에 준하게 정의한다(NFR-21) | Yes |
| T-014 | `lib/storage/schema.ts` 작성: `KanbanState`용 Zod 스키마 (status 리터럴 유니온, 길이 상한, `card.boardId` 참조 무결성 검증) | 신뢰할 수 없는 저장 데이터를 로드 시점에 전량 검증한다(FR-45, 보안 고려사항) | Yes |
| T-015 | `lib/storage/migrations.ts` 작성: 마이그레이션 테이블 골격, 미래 버전 거부 로직 | 향후 스키마 변경에 대비한 마이그레이션 경로를 마련한다(FR-44) | Yes |
| T-016 | `lib/storage/localStorage.ts` 작성: `LocalStorageRepository` 구현 (`load`/`save`/`clear`, 손상 데이터 백업 후 `corrupt` 반환, `QuotaExceededError` 처리) | 실제 브라우저 저장을 담당하고 손상·용량초과를 정상 결과로 표현한다(FR-45~47) | Yes |

---

## Task Group 4 — 상태 연결 & 하이드레이션

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-017 | `KanbanContext` + `KanbanProvider` 구현: `useReducer(kanbanReducer)`로 전역 상태 제공 | 도메인 상태를 앱 전역에서 공유 가능하게 배선한다 | Yes |
| T-018 | 하이드레이션 처리: `hydrated: false` 초기값 → `useEffect`에서 `repository.load()` 호출 → `HYDRATE` dispatch, 로딩 중 스켈레톤 렌더 | 서버/클라이언트 첫 렌더 불일치를 방지한다(plan.md §3.2) | Yes |
| T-019 | 영속화 effect 연결: reducer 상태 변경 시 `repository.save()` 1회 호출, `quota-exceeded` 시 직전 상태로 롤백 | 낙관적 갱신과 저장 실패 시 화면-저장소 일치를 보장한다(FR-24, FR-46, FR-47) | Yes |
| T-020 | `empty`/`corrupt`/`unsupported-version` 로드 결과 처리: 최초 방문 시 기본 보드 자동 생성, 손상 시 초기화 경로 제공 | 최초 진입과 데이터 손상 시나리오를 앱 크래시 없이 처리한다(FR-38, FR-45) | Yes |
| T-021 | 다중 탭 대응: `storage` 이벤트 구독 후 변경 감지 배너 표시 (자동 병합 없음) | 여러 탭에서 연 경우 사용자가 최소한 불일치를 인지하게 한다(plan.md §7.5) | No |

---

## Task Group 5 — 정적 보드 UI (드래그 없음)

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-022 | `app/layout.tsx`(서버 컴포넌트, `<html lang="ko">`, 폰트, `globals.css`) 및 `app/page.tsx`(`"use client"`, Provider 연결) 작성 | 앱 진입점과 서버/클라이언트 경계를 확정한다 | Yes |
| T-023 | `components/board/BoardPage.tsx` 작성: 헤더 + 보드 영역 조립, 하이드레이션 전 스켈레톤 표시 | 화면 최상위 조립 컴포넌트를 구성한다 | Yes |
| T-024 | `components/board/Column.tsx` 작성: 헤더(컬럼명 + 카드 개수), 빈 상태 안내, 컬럼 내부 세로 스크롤 | 3개 고정 컬럼의 표시 규칙을 구현한다(FR-1~5) | Yes |
| T-025 | `components/board/CardItem.tsx` 작성: 제목, 설명 보유 여부, 마감일 요약 표시 (드래그 없는 정적 버전) | 카드 표면 UI를 우선 구현해 이후 DnD 연결의 기반을 만든다(FR-14) | Yes |
| T-026 | `components/board/DueDateBadge.tsx` 작성: 지남/임박/여유를 아이콘+텍스트+색으로 동시 표현 | 마감일 상태를 색상에만 의존하지 않고 전달한다(FR-41, NFR-6) | Yes |

---

## Task Group 6 — Drag & Drop 통합 (dnd-kit)

**복잡도: High**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-027 | `KanbanBoard.tsx`에 단일 `DndContext` 구성, `PointerSensor`(distance: 8), `TouchSensor`(delay: 200, tolerance: 8), `KeyboardSensor`(`sortableKeyboardCoordinates`) 등록, 충돌 감지 `closestCorners` 적용 | 마우스·터치·키보드 세 입력 방식을 하나의 DnD 컨텍스트로 지원한다(FR-15, FR-26, NFR-14) | Yes |
| T-028 | `Column`에 `useDroppable` + `SortableContext`(`verticalListSortingStrategy`), `CardItem`에 `useSortable` 연결 | 컬럼 간 이동과 컬럼 내 재정렬, 삽입 위치 플레이스홀더를 라이브러리 차원에서 구현한다(FR-17, FR-18, FR-21) | Yes |
| T-029 | `components/board/CardOverlay.tsx` 작성 후 `DragOverlay`에 연결, 원본 카드는 드래그 중 반투명 처리 | 들어 올려진 카드의 시각 상태를 구현한다(FR-16) | Yes |
| T-030 | `onDragEnd`에서 dnd-kit `active`/`over`를 값 객체로 변환해 `resolveDrop()` 호출 → `Move` 반환 시 `CARD_MOVE` dispatch, `null`이면 dispatch/저장 생략 | 드롭 결과를 도메인 계산과 연결하고 제자리 드롭 시 no-op을 보장한다(FR-19~22, SC-2, SC-5) | Yes |
| T-031 | `onDragCancel` 및 유효 영역 밖 드롭 처리: 상태 변경 없이 원위치 복귀 | 취소 경로를 명시적으로 구현한다(FR-23, SC-6) | Yes |
| T-032 | `lib/a11y/announcements.ts` 작성(한국어 안내문) + `components/system/LiveRegion.tsx` 구현, `accessibility.announcements`에 연결 | 드래그 각 단계를 스크린리더로 안내한다(FR-31, NFR-10) | Yes |
| T-033 | `prefers-reduced-motion` 감지 시 드롭 애니메이션 duration 0 처리 | 모션 축소 설정을 존중한다(NFR-11) | No |

---

## Task Group 7 — 카드 CRUD UI

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-034 | `components/system/ConfirmDialog.tsx` 작성: 포커스 트랩을 갖춘 확인 다이얼로그 프리미티브 | 삭제 등 되돌리기 어려운 동작에 재사용할 확인 UI 기반을 만든다 | Yes |
| T-035 | `components/card/CardDialog.tsx` 작성: 생성/편집 공용, 제목·설명·마감일 입력, `validateCardInput` 연동, 취소 시 원값 유지 | 카드 생성·편집 흐름을 구현한다(FR-6~11, FR-13, SC-10, SC-11) | Yes |
| T-036 | `components/card/DeleteCardDialog.tsx` 작성: `ConfirmDialog` 재사용, 확인 후 `CARD_DELETE` dispatch | 카드 삭제 확인 절차를 구현한다(FR-12, SC-13) | Yes |

---

## Task Group 8 — 다중 보드 UI

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-037 | `components/board/BoardToolbar.tsx` 작성: 보드 목록/전환 UI | 보드 전환 시 해당 보드 카드만 표시되게 한다(FR-33, SC-14) | Yes |
| T-038 | `BoardToolbar`에 보드 추가·이름 변경 UI 연결 (`BOARD_CREATE`, `BOARD_RENAME` dispatch) | 보드 생성과 이름 변경 흐름을 구현한다(FR-32, FR-34) | Yes |
| T-039 | `BoardToolbar`에 보드 삭제 UI 연결: `ConfirmDialog` 재사용, 삭제 시 카드 함께 삭제됨을 사전 고지, 보드가 1개일 때 삭제 버튼 비활성화 | 보드 삭제 확인 절차와 마지막 보드 보호 규칙을 구현한다(FR-35, FR-36, SC-16) | Yes |
| T-040 | `activeBoardId` 변경 시 `BOARD_SELECT` dispatch 및 저장 연결 | 마지막으로 연 보드를 기억해 재방문 시 자동으로 열리게 한다(FR-37, SC-15) | Yes |

---

## Task Group 9 — 저장소 오류 UI

**복잡도: Low**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-041 | `components/system/StorageAlert.tsx` 작성: 손상/용량초과/저장실패/다중 탭 변경 배너, 손상 시 초기화(`RESET`) 액션 제공 | 저장 계층 문제를 사용자에게 명확히 표면화한다(FR-45~47, SC-9) | Yes |
| T-042 | 프라이버시 고지 문구(데이터는 이 브라우저에만 저장됨) UI 노출 | 알려진 한계를 사용자에게 인지시킨다(spec.md §7 제약) | No |

---

## Task Group 10 — 접근성 및 반응형 마무리

**복잡도: Medium**

| ID | 태스크 | 목적(Purpose) | 필수(Required) |
|----|--------|----------------|-----------------|
| T-043 | 전체 인터랙티브 요소에 `Tab`/`Shift+Tab` 이동 경로와 시각적 포커스 표시(outline) 적용 | 키보드만으로 모든 요소에 도달·조작 가능하게 한다(FR-27, NFR-8) | Yes |
| T-044 | `Column`/`CardItem`에 적절한 ARIA role·label 부여 | 스크린리더가 컬럼과 카드 구조를 이해하도록 한다(NFR-9) | Yes |
| T-045 | 반응형 레이아웃 적용: 데스크톱(≥1024px) 3컬럼 가로 배치, 태블릿/모바일(<768px) 가로 스크롤 또는 대안 레이아웃 | 화면 크기별 접근성을 보장한다(NFR-12, NFR-13) | Yes |
| T-046 | 모든 인터랙티브 요소(버튼, 드래그 핸들 등) 터치 대상 최소 44×44px 확보, 드래그 핸들에 `touch-action: none` 적용(컬럼 스크롤 영역 제외) | 터치 조작성과 스크롤 충돌 방지를 만족한다(NFR-16, NFR-14, US-10) | Yes |
| T-047 | 텍스트/배경 명도 대비 점검 및 조정 (본문 4.5:1, 큰 텍스트 3:1 이상) | WCAG 2.1 AA 색상 대비 기준을 충족한다(NFR-7) | Yes |

---

## 요약

- 총 태스크 수: **47개** (T-001 ~ T-047)
- 총 그룹 수: **10개**
- 그룹별 복잡도: Setup(Low) · Domain(Medium) · Storage(Medium) · State/Hydration(Medium) · Static UI(Medium) · Drag&Drop(High) · Card CRUD(Medium) · Multi-board(Medium) · Storage Alerts(Low) · Accessibility/Responsive(Medium)
- 제외됨(사용자 요청): Vitest/Playwright/axe 테스트 작성 및 테스트 도구 설치. 필요 시 이후 별도 실행으로 보완한다.

## 다음 단계

태스크를 순서대로 구현한다.

```bash
/sdd:implement --all
```
