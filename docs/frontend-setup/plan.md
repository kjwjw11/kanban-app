# kanban-app 구현 계획서 (Implementation Plan)

- 브랜치: `frontend-setup`
- 작성일: 2026-08-06
- 기준 명세: [spec.md](./spec.md)
- 상태: 초안 (승인 대기)

---

## 1. Original Tech Stack Request

> frontend는 Nextjs, dnd-kit, Tailwindcss를 사용하고 안정적인 버전을 선택하도록 한다. 상태 관리는 localStorage를 활용한다. backend와 배포는 이번 작업에서는 구현하지 않는다.

이 요청을 그대로 채택한다. 여기에 더해 명세가 요구하는 항목(NFR-20 순수 함수 테스트, NFR-22 DnD 자동화 테스트, FR-45 손상 데이터 복구)을 만족하기 위해 TypeScript, Vitest, Playwright, Zod를 추가한다.

---

## 2. Technology Stack

### 선택 원칙 — "안정적인 버전"의 정의

이 프로젝트에서 안정 버전이란 **최신 버전이 아니라, 충분한 패치가 누적되어 생태계 호환이 검증된 버전**을 뜻한다. 구체적으로 (1) 정식 릴리스(rc/beta/canary 아님), (2) 해당 메이저가 출시 후 수개월 이상 유지보수되며 패치 릴리스가 누적된 상태, (3) 함께 쓰는 라이브러리들의 peerDependencies를 모두 만족하는 조합. 아래 버전은 2026-08-06 기준 npm 레지스트리에서 실제로 확인한 값이다.

| 영역 | 선택 | 버전 | 선택 이유 |
|------|------|------|-----------|
| 언어 | TypeScript | `5.9.3` | 5.x 계열의 마지막 안정 라인. TS 7(네이티브 포트)은 최신이지만 ESLint·Next 플러그인 생태계 검증이 덜 되어 채택하지 않는다 |
| 프레임워크 | Next.js (App Router) | `15.5.22` | 최신은 16.3.0이지만 15.5 라인은 `backport` dist-tag로 별도 유지보수되는 성숙 라인이며 패치가 22회 누적됐다. 본 앱은 서버 기능을 쓰지 않아 16의 신기능이 주는 이득이 없다 |
| 런타임 | React / React DOM | `19.2.8` | Next 15.5가 요구하는 React 19 라인의 안정 패치 |
| DnD | `@dnd-kit/core` | `6.3.1` | 키보드 센서를 1급으로 제공하는 유일한 주류 라이브러리. FR-15·FR-27~31을 라이브러리 차원에서 충족 |
| DnD | `@dnd-kit/sortable` | `10.0.0` | 컬럼 내 재정렬(FR-21)·컬럼 간 이동(FR-19) 프리셋. peer로 `@dnd-kit/core@^6.3.0` 요구 → 위 조합과 정확히 일치 |
| DnD | `@dnd-kit/modifiers` | `9.0.0` | `restrictToWindowEdges` 등 드래그 제약 |
| DnD | `@dnd-kit/utilities` | `3.2.2` | `CSS.Transform` 유틸 |
| 스타일 | Tailwind CSS | `4.3.3` | v4는 2025년 초 출시 후 3개 마이너를 거친 성숙 라인. CSS-first 설정(`@theme`)으로 별도 JS 설정 파일이 없다 |
| 스타일 빌드 | `@tailwindcss/postcss` | `4.3.3` | v4의 PostCSS 플러그인. Next 15의 기본 PostCSS 파이프라인에 그대로 연결 |
| 검증 | Zod | `4.4.3` | localStorage에서 읽은 미신뢰 JSON의 스키마 검증(FR-45). 손상 감지를 직접 짠 타입가드 대신 스키마 1곳으로 집약 |
| 단위/컴포넌트 테스트 | Vitest + Testing Library | `4.1.10` / `16.3.2` | 순수 함수(NFR-20)와 컴포넌트 테스트 |
| E2E | Playwright | `1.62.1` | 실제 브라우저에서의 포인터 드래그·키보드 이동·모바일 터치 검증(NFR-22, SC-17~19) |
| 접근성 검사 | `@axe-core/playwright` | `4.12.1` | SC-20(WCAG 2.1 AA 위반 0건) 자동 검증 |

### 채택하지 않은 대안

- **Vite + React SPA**: 백엔드가 없는 앱에는 사실 더 가볍다. 그럼에도 Next.js를 쓰는 이유는 사용자 지정이며, 추후 백엔드 도입 시(NFR-21의 확장 시나리오) 라우트 핸들러로 자연스럽게 이어지기 때문이다.
- **`react-beautiful-dnd` / `@hello-pangea/dnd`**: DX는 좋지만 원본은 유지보수가 중단됐고, dnd-kit이 키보드·터치·가상 스크롤에서 더 넓은 제어를 준다.
- **Zustand / Redux Toolkit**: 상태 트리가 단일 보드 집합 하나뿐이라 `useReducer` + Context로 충분하다. 외부 상태 라이브러리는 순수 리듀서를 감싸는 껍데기만 늘린다.
- **Next 16 / Tailwind v3.4-lts**: 각각 "너무 새것"과 "직전 세대"에 해당해 안정성 기준의 반대편 극단이다.

---

## 3. Architecture Overview

### 3.1 계층 구조

전 구간이 브라우저에서만 동작하는 **3계층 클라이언트 아키텍처**다. 핵심 원칙은 *도메인 로직은 React도 브라우저도 모른다*는 것이다.

```
┌─────────────────────────────────────────────────────────────┐
│  UI Layer  (app/, components/)                              │
│  - React 컴포넌트, Tailwind 스타일, dnd-kit 센서/컨텍스트   │
│  - 드롭 이벤트를 "의도(Action)"로 번역만 하고 계산은 안 함  │
└───────────────────────────┬─────────────────────────────────┘
                            │ dispatch(Action)
┌───────────────────────────▼─────────────────────────────────┐
│  Domain Layer  (lib/domain/) — 순수 함수, 의존성 0          │
│  - kanbanReducer(state, action) → state                     │
│  - resolveDrop(), reorderWithin(), moveAcross()             │
│  - classifyDueDate(), validateCardInput()                   │
│  ★ NFR-20: UI 없이 단위 테스트 가능한 유일한 진실 공급원    │
└───────────────────────────┬─────────────────────────────────┘
                            │ persist(nextState)
┌───────────────────────────▼─────────────────────────────────┐
│  Persistence Layer  (lib/storage/)                          │
│  - KanbanRepository 인터페이스 (load / save / clear)        │
│  - LocalStorageRepository 구현 + 스키마 검증 + 마이그레이션 │
│  ★ NFR-21: 백엔드 교체 시 이 인터페이스만 갈아끼운다        │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Next.js 사용 방식

- **App Router, 단일 라우트 `/`**. 라우팅이 필요한 화면 전환이 없다(보드 전환은 상태 변경).
- `app/layout.tsx`는 서버 컴포넌트(메타데이터·폰트·전역 CSS만), `app/page.tsx`부터 `"use client"`. localStorage는 서버에 존재하지 않으므로 데이터에 접근하는 모든 컴포넌트는 클라이언트다.
- **하이드레이션 불일치 방지**: 서버 렌더 시점에는 저장 데이터를 알 수 없다. `KanbanProvider`는 `hydrated: false` 상태로 시작해 서버/첫 클라이언트 렌더에서 동일한 스켈레톤을 그리고, `useEffect`에서 저장소를 읽은 뒤 `hydrated: true`로 전환한다. 이 한 곳에서만 처리하고 컴포넌트마다 `typeof window` 분기를 흩뿌리지 않는다.
- `next.config.ts`에 `output: 'export'`를 **설정만 해두고 배포는 하지 않는다**(사용자 요청 범위 밖). 순수 정적 산출물임을 빌드로 증명하는 용도다.

### 3.3 드래그 앤 드롭 파이프라인

```
onDragStart  → activeCardId 설정, DragOverlay 렌더, ARIA "들어 올림" 안내
onDragOver   → (컬럼 간 이동 시) 미리보기용 위치만 계산. 저장소 쓰기 없음(NFR-4)
onDragEnd    → resolveDrop() 호출
               ├─ null 반환(제자리 드롭) → dispatch 안 함, 저장 안 함 (FR-22, SC-5)
               └─ Move 반환 → dispatch(MOVE_CARD) → 리듀서가 status·order 재계산
                              → 저장소 1회 쓰기 (SC-22)
onDragCancel → 상태 변경 없음, 원위치 복귀 (FR-23)
```

`resolveDrop()`은 dnd-kit의 `active`/`over` 정보를 **평범한 값 객체로 번역한 뒤** 호출한다. 즉 도메인 함수는 dnd-kit 타입을 import하지 않는다. 이것이 SC-23("UI 없이 단위 테스트")을 가능하게 하는 경계다.

---

## 4. Data Models

### 4.1 도메인 타입 (`lib/domain/types.ts`)

```ts
export const STATUSES = ['todo', 'in_progress', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  todo: '할일',
  in_progress: '진행중',
  done: '완료',
};

export interface Board {
  id: string;          // crypto.randomUUID()
  name: string;        // 1~50자
  createdAt: string;   // ISO 8601
  updatedAt: string;
}

export interface Card {
  id: string;
  boardId: string;
  title: string;              // 1~100자, trim 후 비어있으면 무효 (FR-7)
  description: string;        // 0~2000자, 빈 문자열 허용 (FR-8)
  dueDate: string | null;     // 'YYYY-MM-DD' (로컬 타임존 날짜, 시각 없음) (FR-9)
  status: Status;
  order: number;              // 같은 (boardId, status) 안에서 0부터 연속하는 정수
  createdAt: string;
  updatedAt: string;
}

export interface KanbanState {
  schemaVersion: 1;
  boards: Board[];
  cards: Card[];
  activeBoardId: string;      // FR-37: 마지막으로 연 보드
}
```

**설계 판단**

- `cards`를 보드별로 중첩하지 않고 **평평한 배열**로 둔다. 이동은 `status`/`order` 필드 갱신이라는 한 가지 연산으로 끝나고, 중첩 구조에서 발생하는 "두 배열에서 빼고 넣기" 버그 표면이 사라진다. 렌더 시 `selectColumnCards(state, boardId, status)`가 필터+정렬해 뷰 모델을 만든다.
- `order`는 **소수(fractional) 인덱스가 아니라 0부터의 연속 정수**로 둔다. 이동 시 영향받는 컬럼(최대 2개)의 카드만 재번호를 매긴다. 카드 수가 보드당 수백 개라는 가정(NFR: 200개 기준) 아래 재번호 비용은 무시할 수 있고, 소수 인덱스가 겪는 정밀도 고갈 문제를 아예 만들지 않는다.
- `dueDate`를 `Date`가 아닌 `'YYYY-MM-DD'` 문자열로 저장한다. JSON 왕복에서 타임존이 개입해 날짜가 하루 밀리는 사고를 원천 차단한다(가정: 로컬 타임존 기준 판정).
- `description`은 `null` 대신 빈 문자열로 정규화한다. "없음"의 표현이 두 가지가 되는 것을 막는다.

### 4.2 저장 포맷 (localStorage)

| 항목 | 값 |
|------|-----|
| 키 | `kanban-app:state` |
| 값 | `KanbanState`를 `JSON.stringify`한 문자열 |
| 버전 필드 | `schemaVersion: 1` (FR-44) |

```jsonc
{
  "schemaVersion": 1,
  "boards": [
    { "id": "b-1", "name": "내 보드", "createdAt": "2026-08-06T01:00:00.000Z", "updatedAt": "..." }
  ],
  "cards": [
    {
      "id": "c-1", "boardId": "b-1", "title": "명세 검토", "description": "",
      "dueDate": "2026-08-08", "status": "todo", "order": 0,
      "createdAt": "...", "updatedAt": "..."
    }
  ],
  "activeBoardId": "b-1"
}
```

**단일 키에 전체 상태를 담는 이유**: 보드/카드를 여러 키로 쪼개면 저장 중 실패 시 키 사이에 불일치가 남는다(FR-47 위반). 단일 키 쓰기는 원자적이므로 "성공 아니면 이전 상태 그대로"가 보장된다. 5MB 한도 대비 카드 200개는 대략 60KB 수준이라 용량 여유가 충분하다.

### 4.3 마이그레이션 (`lib/storage/migrations.ts`)

```ts
type Migration = (raw: unknown) => unknown;
const MIGRATIONS: Record<number, Migration> = {
  // 1 → 2 이후 추가. 현재는 비어 있고, 스키마 버전이 미래 값이면 로드를 거부한다.
};
```

`schemaVersion`이 현재보다 **낮으면** 순차 마이그레이션, **높으면**(더 새 버전의 앱이 쓴 데이터) 덮어쓰지 않고 사용자에게 알린다.

---

## 5. API Design

**해당 없음 — 이번 범위에 서버 API가 없다** (사용자 지시: backend 미구현, spec 제약 "백엔드 없음").

대신 향후 백엔드를 붙일 때 UI 계층을 건드리지 않기 위한 **내부 저장소 계약**을 API에 준하는 경계로 정의한다(NFR-21).

```ts
// lib/storage/repository.ts
export interface KanbanRepository {
  load(): Promise<LoadResult>;
  save(state: KanbanState): Promise<SaveResult>;
  clear(): Promise<void>;
}

export type LoadResult =
  | { kind: 'ok'; state: KanbanState }
  | { kind: 'empty' }                                  // 최초 방문 → 기본 보드 생성 (FR-38)
  | { kind: 'corrupt'; reason: string; rawBackup: string }  // (FR-45)
  | { kind: 'unsupported-version'; found: number };

export type SaveResult =
  | { kind: 'ok' }
  | { kind: 'quota-exceeded' }                         // (FR-46)
  | { kind: 'unavailable'; reason: string };           // 시크릿 모드/저장소 차단
```

- 반환 타입이 **예외가 아니라 판별 유니온**이다. 저장 실패는 예외적 사건이 아니라 UI가 반드시 표현해야 하는 정상 결과이기 때문이다(FR-46, FR-47).
- 인터페이스를 `Promise` 기반으로 둔다. localStorage는 동기지만, 훗날 IndexedDB/HTTP로 교체할 때 호출부 시그니처가 바뀌지 않는다.
- `corrupt` 시 원본 문자열을 `kanban-app:corrupt-backup`에 백업한 뒤 사용자에게 초기화 경로를 제시한다. 사용자의 데이터를 말없이 버리지 않는다.

---

## 6. Component Structure

### 6.1 디렉터리 레이아웃

```
app/
  layout.tsx                 서버 컴포넌트: <html lang="ko">, 폰트, globals.css
  page.tsx                   "use client" 경계, <KanbanProvider><BoardPage/>
  globals.css                Tailwind 진입점 + @theme 토큰

components/
  board/
    BoardPage.tsx            헤더 + 보드 영역 조립, 하이드레이션 전 스켈레톤
    BoardToolbar.tsx         보드 선택/추가/이름변경/삭제 (FR-32~36)
    KanbanBoard.tsx          DndContext, 센서, 충돌 감지, DragOverlay, 안내문
    Column.tsx               useDroppable + SortableContext, 헤더·개수·빈 상태 (FR-3~5)
    CardItem.tsx             useSortable, 카드 표면 (FR-14)
    CardOverlay.tsx          DragOverlay 안에 그려지는 들어올린 카드 (FR-16)
    DueDateBadge.tsx         마감일 배지: 아이콘 + 텍스트 + 색 (FR-39~42)
  card/
    CardDialog.tsx           생성/편집 공용 다이얼로그 (FR-6~11, FR-13)
    DeleteCardDialog.tsx     삭제 확인 (FR-12)
  system/
    ConfirmDialog.tsx        확인 다이얼로그 프리미티브 (포커스 트랩)
    StorageAlert.tsx         손상/용량초과/저장실패 배너 (FR-45~47)
    LiveRegion.tsx           aria-live="assertive" 안내 출력 (FR-31, NFR-10)

lib/
  domain/
    types.ts                 위 4.1
    reducer.ts               kanbanReducer + Action 유니온
    move.ts                  resolveDrop / moveAcross / reorderWithin  ★핵심
    cards.ts                 createCard / updateCard / validateCardInput
    boards.ts                createBoard / renameBoard / canDeleteBoard
    dueDate.ts               classifyDueDate
    selectors.ts             selectColumnCards / selectCounts
  storage/
    repository.ts            인터페이스 + 결과 타입
    localStorage.ts          LocalStorageRepository 구현
    schema.ts                Zod 스키마 (FR-45)
    migrations.ts            (FR-44)
  a11y/
    announcements.ts         dnd-kit 한국어 안내문 (FR-31)

test/
  unit/                      Vitest: domain/*
  component/                 Vitest + RTL: 다이얼로그·배지·컬럼
  e2e/                       Playwright: DnD·키보드·터치·axe
```

### 6.2 트리와 책임 분담

```
<BoardPage>
├── <StorageAlert/>                     저장 계층 문제 표면화
├── <BoardToolbar/>                     보드 전환·CRUD
└── <KanbanBoard>                       ← DndContext 하나. 드래그의 유일한 소유자
    ├── <Column status="todo">          ← useDroppable + SortableContext
    │   ├── 헤더: "할일" + 개수 배지
    │   ├── <CardItem/> × N             ← useSortable
    │   └── 빈 상태 안내 (드롭 가능 유지)
    ├── <Column status="in_progress">
    ├── <Column status="done">
    ├── <DragOverlay><CardOverlay/></DragOverlay>
    └── <LiveRegion/>
```

- **`DndContext`는 앱 전체에 정확히 하나**다. 컬럼마다 두면 컬럼 간 이동을 라이브러리가 인지하지 못한다.
- `CardItem`은 표시 전용이다. 드롭 결과 계산·저장·상태 판단을 하지 않는다. 카드가 자기 위치를 계산하기 시작하면 SC-23의 단위 테스트 경계가 무너진다.
- 컬럼 내부만 스크롤되도록 `Column`에 `overflow-y-auto`, 데스크톱에서는 컬럼 높이 고정(FR-5).

### 6.3 dnd-kit 설정 (핵심 세부)

```ts
const sensors = useSensors(
  useSensor(PointerSensor, {
    // FR-26: 8px 이동 전에는 드래그로 보지 않는다 → 카드 안 텍스트 선택/클릭과 충돌 방지
    activationConstraint: { distance: 8 },
  }),
  useSensor(TouchSensor, {
    // NFR-14 / US-10: 길게 눌러야 들리므로 세로 스크롤 제스처와 구분된다
    activationConstraint: { delay: 200, tolerance: 8 },
  }),
  useSensor(KeyboardSensor, {
    // FR-27~30: Space/Enter로 들고, 방향키로 이동, Enter 확정, Esc 취소
    coordinateGetter: sortableKeyboardCoordinates,
  }),
);
```

- 충돌 감지: `closestCorners`. 컬럼과 카드가 섞인 드롭 대상에서 `closestCenter`보다 삽입 위치 예측이 정확하다.
- `DragOverlay`를 쓰고 원본 카드는 반투명 처리한다(FR-16). 오버레이 방식이라야 컬럼의 `overflow` 안에서도 드래그 중 카드가 잘리지 않는다.
- 삽입 위치 플레이스홀더(FR-18)는 `SortableContext` + `verticalListSortingStrategy`의 자리 밀림으로 표현한다.
- `accessibility.announcements`에 한국어 문구를 주입한다(FR-31). 예: `"${STATUS_LABEL[from]} 컬럼 ${i}번째 카드 '${title}'을(를) 들었습니다."`
- 드래그 손잡이 요소에 `touch-action: none`을 주되 컬럼 스크롤 영역에는 주지 않는다.
- `prefers-reduced-motion`(NFR-11)에서는 dnd-kit의 드롭 애니메이션 duration을 0으로 낮춘다.

---

## 7. State Management

### 7.1 데이터 흐름

```
사용자 조작 (드롭 / 폼 제출 / 버튼)
        │
        ▼
   dispatch(Action)                    ← 컴포넌트가 하는 일은 여기까지
        │
        ▼
   kanbanReducer(state, action)        ← 순수 함수. 모든 계산이 여기 (NFR-20)
        │
        ├──▶ 새 state → React 리렌더 (낙관적 갱신, FR-24 / NFR-3)
        │
        └──▶ persistEffect: repository.save(nextState)
                 ├─ ok             → 끝
                 ├─ quota-exceeded → 배너 표시 + 직전 state로 롤백 (FR-46, FR-47)
                 └─ unavailable    → 배너 표시 ("이 세션에서만 유지됨")
```

### 7.2 상태 보관 위치

| 상태 종류 | 보관 위치 | 이유 |
|-----------|-----------|------|
| 보드·카드 도메인 데이터 | `useReducer` + `KanbanContext` | 앱 전역 공유, 영속 대상 |
| 드래그 중 임시 상태(`activeId`) | `KanbanBoard` 로컬 `useState` | 드롭 확정 전이므로 영속 대상이 아니다. 여기에 도메인 상태를 섞으면 NFR-4(드래그 중 저장 금지)를 어기기 쉬워진다 |
| 다이얼로그 열림/편집 중 초안 | 다이얼로그 로컬 `useState` | 취소 시 그냥 버리면 되므로(FR-13) 전역에 올릴 이유가 없다 |
| 하이드레이션 여부 | Provider 로컬 | SSR 불일치 방지 |

### 7.3 Action 목록

```ts
type Action =
  | { type: 'HYDRATE'; state: KanbanState }
  | { type: 'CARD_CREATE'; boardId: string; status: Status; input: CardInput }
  | { type: 'CARD_UPDATE'; cardId: string; input: CardInput }
  | { type: 'CARD_DELETE'; cardId: string }
  | { type: 'CARD_MOVE'; move: Move }          // resolveDrop()의 산출물
  | { type: 'BOARD_CREATE'; name: string }
  | { type: 'BOARD_RENAME'; boardId: string; name: string }
  | { type: 'BOARD_DELETE'; boardId: string }
  | { type: 'BOARD_SELECT'; boardId: string }
  | { type: 'RESET' };                          // 손상 복구 (FR-45)
```

### 7.4 이동 계산 — `lib/domain/move.ts`

SC-23이 겨냥하는 바로 그 함수다. UI 타입에 의존하지 않는 값만 받는다.

```ts
export interface DropTarget {
  status: Status;
  index: number;            // 대상 컬럼에서의 삽입 인덱스
}

export interface Move {
  cardId: string;
  from: { status: Status; index: number };
  to: DropTarget;
}

/** 제자리 드롭이면 null을 반환한다 → 호출부는 dispatch도 save도 하지 않는다 (FR-22) */
export function resolveDrop(
  state: KanbanState, boardId: string, cardId: string, target: DropTarget,
): Move | null;

/** 영향받는 컬럼(최대 2개)의 order를 0..n-1로 재번호한다 (FR-20, FR-21) */
export function applyMove(state: KanbanState, move: Move): KanbanState;
```

규칙:
1. `from.status !== to.status` → 카드 `status`를 `to.status`로 교체(FR-19) 후 양쪽 컬럼 재번호.
2. 같으면 `status` 유지, 해당 컬럼만 재번호(FR-21).
3. `from`과 `to`가 같은 컬럼·같은 인덱스면 `null`(FR-22, SC-5).
4. 모든 변경 카드의 `updatedAt` 갱신. 재번호만 된 이웃 카드는 갱신하지 않는다(사용자가 손대지 않았으므로).

### 7.5 영속화 규칙

- 저장은 **드롭 확정·폼 저장·삭제 확정 시점의 1회 쓰기**다. `onDragOver`에서는 절대 쓰지 않는다(NFR-4, SC-22).
- `HYDRATE` 액션은 저장을 유발하지 않는다(읽은 것을 그대로 되쓰는 낭비이자 무한 루프의 씨앗).
- 저장 실패 시 **직전 상태로 롤백**하고 배너를 띄운다. 화면과 저장소가 어긋난 채 조용히 진행하지 않는다(FR-47).
- **다중 탭**: `storage` 이벤트를 구독해 다른 탭의 변경을 감지하면 "다른 탭에서 보드가 변경되었습니다. 새로고침하세요." 배너를 띄운다. 자동 병합은 하지 않는다(spec 가정: 동시 편집 충돌 미고려). 마지막 쓰기가 이기는 상황을 사용자가 최소한 인지하게 만드는 것이 목표다.

---

## 8. Security Considerations

백엔드·인증이 없으므로 위협 모델은 **브라우저 안에서 완결**된다. 서버 측 인가나 세션 보호는 해당 사항이 없고, 대신 아래 항목이 실질적 리스크다.

| 항목 | 위협 | 대응 |
|------|------|------|
| XSS (NFR-18) | 카드 제목·설명·보드명에 `<script>`나 `<img onerror>`가 들어감 | React의 기본 이스케이프에 의존한다. **`dangerouslySetInnerHTML`을 코드베이스에서 전면 금지**하고 ESLint `react/no-danger` 규칙을 error로 켠다. 마크다운 렌더링을 도입하지 않는다(설명은 `white-space: pre-wrap` 평문) |
| 저장소 오염 | DevTools나 확장 프로그램이 localStorage에 임의 JSON을 주입 | 로드 시 Zod 스키마 전량 검증(FR-45). `status`는 리터럴 유니온, 문자열은 길이 상한, `id` 참조 무결성(`card.boardId`가 실존 보드인지)까지 확인. 검증 실패분은 버리거나 전체를 `corrupt`로 처리 |
| 데이터 유출 (NFR-17) | 사용자 데이터가 외부로 나감 | 네트워크 호출 코드를 두지 않는다. 폰트는 `next/font/local`로 자체 호스팅해 외부 도메인 요청을 만들지 않는다. 이미지/CDN 미사용 |
| 서드파티 추적 (NFR-19) | 분석 스크립트가 데이터를 관측 | 애널리틱스·태그매니저·에러 리포팅 SDK를 넣지 않는다. 의존성은 위 표에 열거된 것만 |
| 클릭재킹 | iframe 삽입 | `next.config.ts`에 `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` 헤더 설정 |
| 프롬프트/스크립트 주입 경로 | — | 사용자 입력을 `eval`, `new Function`, `innerHTML`, URL로 전달하는 코드를 만들지 않는다 |

**프라이버시 고지**: 데이터가 이 브라우저에만 저장되며 브라우저 데이터 삭제·시크릿 모드 시 사라진다는 안내를 UI에 한 줄 노출한다(spec 제약의 "알려진 한계로 사용자에게 인지시킨다").

CSP는 정적 배포 시 헤더로 붙이는 것이 정석이나, 배포가 범위 밖이므로 이번에는 `next.config.ts`의 개발용 헤더 설정까지만 둔다.

---

## 9. Testing Strategy

### 9.1 계층별 배분

| 계층 | 도구 | 대상 | 비중 |
|------|------|------|------|
| 단위 | Vitest | `lib/domain/*`, `lib/storage/schema.ts` | 가장 두껍게 |
| 컴포넌트 | Vitest + RTL + jsdom | 다이얼로그 검증, 마감일 배지, 컬럼 개수, 저장 배너 | 중간 |
| E2E | Playwright | DnD 3종 입력, 영속성, 다중 보드, 접근성 | 시나리오별 1개씩 |

의도적으로 **단위 테스트에 무게를 싣는다**. 드롭 로직을 순수 함수로 뽑아낸 이유가 정확히 이것이고(NFR-20), jsdom에서 dnd-kit의 포인터 드래그를 흉내 내는 테스트는 느리고 잘 깨진다.

### 9.2 단위 테스트 — `resolveDrop` / `applyMove` (SC-23)

| 케이스 | 기대 |
|--------|------|
| 할일[1] → 진행중[0] | `status='in_progress'`, 양쪽 컬럼 order가 0..n-1 연속 |
| 할일[0] → 할일[2] | `status` 불변, 해당 컬럼만 재번호 (SC-4) |
| 할일[1] → 할일[1] | `null` 반환 (SC-5) |
| 빈 컬럼에 드롭 | `index=0`, 정상 삽입 (FR-4) |
| 컬럼 마지막 위치에 드롭 | 경계 인덱스 처리 |
| 이동 카드만 `updatedAt` 갱신 | 이웃 카드 `updatedAt` 불변 |
| 카드 200개 보드에서 이동 | order 연속성 불변식 유지 |

그 외 단위 테스트: `validateCardInput`(공백 제목 거부·100자/2000자 경계 — SC-10), `classifyDueDate`(어제/오늘/+3일/+4일 경계, `done` 카드는 지연 아님 — FR-42), Zod 스키마(정상/필드 누락/타입 불일치/알 수 없는 status/보드 참조 깨짐 — SC-9), 마이그레이션(미래 버전 거부).

### 9.3 E2E 시나리오 (Playwright)

| ID | 시나리오 | 커버 |
|----|----------|------|
| E2E-1 | 마우스로 할일→진행중 드래그 후 개수 −1/+1 확인 | SC-2, SC-3 |
| E2E-2 | 컬럼 내 재정렬 후 상태 불변 확인 | SC-4 |
| E2E-3 | 드래그 중 `Esc` → 원위치 복귀 | SC-6 |
| E2E-4 | 이동 후 `page.reload()` → 동일 컬럼·동일 위치 | SC-7 |
| E2E-5 | 키보드만으로 할일→진행중→완료 이동 | SC-17 |
| E2E-6 | 키보드 이동 중 live region 텍스트 검증 | SC-18 |
| E2E-7 | 모바일 프로젝트(Pixel 5/iPhone 13)에서 터치 드래그 | SC-19 |
| E2E-8 | localStorage에 쓰레기 문자열 주입 후 로드 → 복구 UI 노출, 크래시 없음 | SC-9 |
| E2E-9 | 보드 2개 생성 후 카드 격리 확인, 새로고침 시 마지막 보드 복원 | SC-14, SC-15 |
| E2E-10 | 보드 1개일 때 삭제 버튼 비활성 | SC-16 |
| E2E-11 | `@axe-core/playwright`로 WCAG 2.1 AA 위반 0건 | SC-20 |
| E2E-12 | 드래그 중 `localStorage.setItem` 스파이가 0회, 드롭 후 1회 | SC-22 |

E2E-12는 `page.addInitScript`로 `Storage.prototype.setItem`을 감싸 호출 횟수를 세는 방식으로 구현한다. NFR-4를 "빠르니까 괜찮다"가 아니라 실제 호출 횟수로 검증한다.

E2E-1의 포인터 드래그는 `mouse.move`를 여러 단계로 나눠 수행한다(한 번에 이동하면 dnd-kit 센서가 활성화 임계값을 통과하지 못한다).

### 9.4 수동 검증 (자동화가 비용 대비 효과가 낮은 항목)

- 실제 스크린리더(NVDA/VoiceOver)로 FR-31 안내문 청취
- 카드 200개 시드 상태에서 DevTools Performance로 드래그 프레임 확인(SC-21)
- 흑백(grayscale) 필터를 켠 화면에서 마감일 지연 식별(SC-12)

### 9.5 커버리지 기준

`lib/domain/**`은 라인·분기 90% 이상을 게이트로 둔다. UI 컴포넌트에는 수치 목표를 두지 않는다(숫자를 채우려 의미 없는 테스트가 생기는 것을 막는다).

---

## 10. Deployment Plan

**이번 작업에서 배포는 구현하지 않는다** (사용자 지시). 아래는 로컬 개발·검증에 필요한 최소 구성이며, 배포 파이프라인·호스팅·CI는 후속 작업으로 남긴다.

### 10.1 스크립트 (`package.json`)

```jsonc
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "verify": "npm run typecheck && npm run lint && npm run test && npm run test:e2e"
  }
}
```

### 10.2 빌드 특성

- `next.config.ts`에 `output: 'export'`를 설정한다. 서버 런타임 의존이 없다는 사실이 빌드 단계에서 강제 검증되고, 산출물은 `out/`의 정적 파일이 된다. 실제 호스팅은 하지 않는다.
- 환경 변수 없음. 백엔드 URL·키·기능 플래그가 존재하지 않으므로 `.env` 파일을 만들지 않는다.
- 소스맵·번들 분석은 필요할 때 도입한다(선제 설정하지 않는다).

### 10.3 후속 작업으로 남기는 것

정적 호스팅(Vercel/Netlify/GitHub Pages) 설정, CI 워크플로, Lighthouse 예산, CSP 응답 헤더, 에러 리포팅.

---

## 11. Dependencies

모든 버전은 2026-08-06 npm 레지스트리 확인값이다. 정확한 재현을 위해 **캐럿 없이 고정(pinned)** 하고, `package-lock.json`을 커밋한다. 라이브러리 조합의 미묘한 상호작용(특히 dnd-kit ↔ React 19)이 문제의 주 원인이 되는 유형의 앱이므로 자동 마이너 업그레이드를 허용하지 않는다.

### dependencies

| 패키지 | 버전 | 용도 |
|--------|------|------|
| `next` | `15.5.22` | 프레임워크 (App Router) |
| `react` | `19.2.8` | UI 런타임 |
| `react-dom` | `19.2.8` | DOM 렌더러 |
| `@dnd-kit/core` | `6.3.1` | 드래그 앤 드롭 코어, 센서, DragOverlay |
| `@dnd-kit/sortable` | `10.0.0` | 정렬 가능 리스트 프리셋 (peer: `@dnd-kit/core@^6.3.0` ✓) |
| `@dnd-kit/modifiers` | `9.0.0` | 드래그 제약 modifier |
| `@dnd-kit/utilities` | `3.2.2` | `CSS.Transform` 유틸 |
| `zod` | `4.4.3` | 저장 데이터 스키마 검증 |

### devDependencies

| 패키지 | 버전 | 용도 |
|--------|------|------|
| `typescript` | `5.9.3` | 타입 검사 |
| `@types/react` | `19.2.18` | React 타입 |
| `@types/react-dom` | `19.2.x` | ReactDOM 타입 (react-dom 19.2에 맞춤) |
| `@types/node` | `26.1.2` | Node 타입 |
| `tailwindcss` | `4.3.3` | 스타일 |
| `@tailwindcss/postcss` | `4.3.3` | Tailwind v4 PostCSS 플러그인 |
| `eslint` | `9.39.5` | 린트 (flat config) |
| `eslint-config-next` | `15.5.22` | Next 15.5에 대응하는 규칙 세트 |
| `prettier` | `3.9.6` | 포매팅 |
| `prettier-plugin-tailwindcss` | `0.8.1` | 클래스 정렬 |
| `vitest` | `4.1.10` | 단위/컴포넌트 테스트 러너 |
| `@vitejs/plugin-react` | `6.0.5` | Vitest에서 JSX 변환 |
| `jsdom` | `30.0.1` | 컴포넌트 테스트용 DOM |
| `@testing-library/react` | `16.3.2` | 컴포넌트 테스트 |
| `@testing-library/user-event` | `14.6.3` | 사용자 상호작용 시뮬레이션 |
| `@testing-library/jest-dom` | `6.x` | DOM matcher |
| `@playwright/test` | `1.62.1` | E2E |
| `@axe-core/playwright` | `4.12.1` | 접근성 자동 검사 |

### 버전 호환 확인 결과

- `@dnd-kit/sortable@10.0.0` → peer `@dnd-kit/core@^6.3.0`, `react@>=16.8.0` → 선택 조합 충족 ✓
- `@dnd-kit/core@6.3.1` → peer `react@>=16.8.0`, `react-dom@>=16.8.0` → React 19.2.8 충족 ✓
- `eslint-config-next@15.5.22` → ESLint 9 flat config 지원 ✓
- Tailwind v4는 `tailwind.config.js`를 만들지 않고 `globals.css`의 `@theme` 블록에서 토큰을 정의한다 (v3 방식과 다름에 주의)

### 의도적으로 넣지 않은 것

`uuid`/`nanoid`(→ `crypto.randomUUID()`), `date-fns`/`dayjs`(→ 날짜 연산이 "오늘로부터 며칠" 한 가지뿐이라 표준 `Date`로 충분), 상태 관리 라이브러리, UI 컴포넌트 라이브러리, 애니메이션 라이브러리.

---

## 12. 구현 순서 (개요)

세부 태스크 분해는 `/sdd:tasks`에서 수행한다. 큰 흐름은 다음과 같다.

1. 프로젝트 스캐폴딩 (Next 15.5 + TS + Tailwind v4 + 린트/테스트 러너)
2. 도메인 계층 + 단위 테스트 (`types` → `move` → `cards`/`boards` → `dueDate`) — **UI보다 먼저**
3. 저장소 계층 + Zod 스키마 + 복구 경로
4. Provider/리듀서 연결, 하이드레이션 처리
5. 정적 보드 UI (컬럼·카드·개수·빈 상태), 드래그 없음
6. dnd-kit 연결: 포인터 → 키보드 → 터치 순
7. 카드 CRUD 다이얼로그, 마감일 배지
8. 다중 보드 툴바
9. 접근성 마감 (ARIA·live region·포커스·reduced motion) + axe
10. E2E 시나리오 작성 및 200장 시드 성능 확인

---

## 다음 단계

이 계획을 태스크 단위로 분해한다.

```bash
/sdd:tasks
```
