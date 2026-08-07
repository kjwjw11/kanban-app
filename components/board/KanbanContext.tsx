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
import { createInitialState, kanbanReducer, type Action } from '../../lib/domain/reducer';
import type { KanbanState } from '../../lib/domain/types';
import { LocalStorageRepository, STORAGE_KEYS } from '../../lib/storage/localStorage';
import type { KanbanRepository } from '../../lib/storage/repository';
import type { StorageAlertState } from '../../lib/storage/alerts';

interface KanbanContextValue {
  state: KanbanState;
  hydrated: boolean;
  dispatch: (action: Action) => void;
  alert: StorageAlertState | null;
  dismissAlert: () => void;
  tabChanged: boolean;
  dismissTabChanged: () => void;
}

const KanbanContext = createContext<KanbanContextValue | null>(null);

export function KanbanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KanbanState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [alert, setAlert] = useState<StorageAlertState | null>(null);
  const [tabChanged, setTabChanged] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const repositoryRef = useRef<KanbanRepository>(new LocalStorageRepository());

  useEffect(() => {
    let cancelled = false;

    repositoryRef.current.load().then((result) => {
      if (cancelled) return;

      switch (result.kind) {
        case 'ok':
          setState(result.state);
          break;
        case 'empty':
          setState(createInitialState());
          break;
        case 'corrupt':
          setState(createInitialState());
          setAlert({ kind: 'corrupt', reason: result.reason });
          break;
        case 'unsupported-version':
          setState(createInitialState());
          setAlert({ kind: 'unsupported-version', found: result.found });
          break;
      }
      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEYS.state && event.storageArea === window.localStorage) {
        setTabChanged(true);
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const dispatch = useCallback((action: Action) => {
    const prev = stateRef.current;
    const next = kanbanReducer(prev, action);
    if (next === prev) return;

    setState(next);
    stateRef.current = next;

    void repositoryRef.current.save(next).then((result) => {
      if (result.kind === 'ok') {
        setAlert(null);
        return;
      }
      if (result.kind === 'quota-exceeded') {
        setState(prev);
        stateRef.current = prev;
        setAlert({ kind: 'quota-exceeded' });
        return;
      }
      setAlert({ kind: 'unavailable', reason: result.reason });
    });
  }, []);

  const dismissAlert = useCallback(() => setAlert(null), []);
  const dismissTabChanged = useCallback(() => setTabChanged(false), []);

  const value = useMemo<KanbanContextValue>(
    () => ({ state, hydrated, dispatch, alert, dismissAlert, tabChanged, dismissTabChanged }),
    [state, hydrated, dispatch, alert, dismissAlert, tabChanged, dismissTabChanged],
  );

  return <KanbanContext.Provider value={value}>{children}</KanbanContext.Provider>;
}

export function useKanban(): KanbanContextValue {
  const context = useContext(KanbanContext);
  if (!context) throw new Error('useKanban은 KanbanProvider 내부에서만 사용할 수 있습니다.');
  return context;
}
