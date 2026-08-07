'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getMyBoard } from '../../lib/db/boardRepository';
import { createCard, listByBoard, removeCard, upsertMany } from '../../lib/db/cardRepository';
import { diffCards } from '../../lib/db/diff';
import type { DataAlertState } from '../../lib/db/alerts';
import { kanbanReducer, type Action } from '../../lib/domain/reducer';
import type { KanbanState } from '../../lib/domain/types';

interface KanbanContextValue {
  state: KanbanState | null;
  hydrated: boolean;
  dispatch: (action: Action) => void;
  alert: DataAlertState | null;
  dismissAlert: () => void;
}

const KanbanContext = createContext<KanbanContextValue | null>(null);

export function KanbanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KanbanState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [alert, setAlert] = useState<DataAlertState | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const boardResult = await getMyBoard();
      if (cancelled) return;
      if (boardResult.kind === 'error') {
        setAlert({ kind: 'load-error', message: boardResult.message });
        setHydrated(true);
        return;
      }

      const cardsResult = await listByBoard(boardResult.board.id);
      if (cancelled) return;
      if (cardsResult.kind === 'error') {
        setAlert({ kind: 'load-error', message: cardsResult.message });
        setHydrated(true);
        return;
      }

      setState({ board: boardResult.board, cards: cardsResult.cards });
      setHydrated(true);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // T-036, T-037, T-038: 액션별 전체 상태를 저장하는 대신, reducer가 실제로 바꾼
  // 카드만 골라(diffCards) Supabase에 반영한다. 실패하면 이전 상태로 롤백한다.
  const dispatch = useCallback((action: Action) => {
    const prev = stateRef.current;
    if (!prev) return;

    const next = kanbanReducer(prev, action);
    if (next === prev) return;

    setState(next);
    stateRef.current = next;

    const { toUpsert, toDeleteIds } = diffCards(prev.cards, next.cards);
    if (toUpsert.length === 0 && toDeleteIds.length === 0) return;

    void persist(action, toUpsert).then((result) => {
      if (result.kind === 'ok') {
        setAlert(null);
        return;
      }
      setState(prev);
      stateRef.current = prev;
      setAlert({ kind: 'write-error', message: result.message });
    });
  }, []);

  const dismissAlert = useCallback(() => setAlert(null), []);

  const value = useMemo<KanbanContextValue>(
    () => ({ state, hydrated, dispatch, alert, dismissAlert }),
    [state, hydrated, dispatch, alert, dismissAlert],
  );

  return <KanbanContext.Provider value={value}>{children}</KanbanContext.Provider>;
}

async function persist(
  action: Action,
  toUpsert: KanbanState['cards'],
): Promise<{ kind: 'ok' } | { kind: 'error'; message: string }> {
  if (action.type === 'CARD_DELETE') {
    const removeResult = await removeCard(action.cardId);
    if (removeResult.kind === 'error') return removeResult;
    if (toUpsert.length === 0) return { kind: 'ok' };
    return upsertMany(toUpsert);
  }

  if (action.type === 'CARD_CREATE') {
    // toUpsert는 새로 생성된 카드 1건뿐이다(같은 컬럼의 다른 카드는 순서가 바뀌지 않는다).
    return createCard(toUpsert[0]!);
  }

  return upsertMany(toUpsert);
}

export function useKanban(): KanbanContextValue {
  const context = useContext(KanbanContext);
  if (!context) throw new Error('useKanban은 KanbanProvider 내부에서만 사용할 수 있습니다.');
  return context;
}
