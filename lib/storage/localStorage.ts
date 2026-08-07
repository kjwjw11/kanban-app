import type { KanbanState } from '../domain/types';
import { migrate } from './migrations';
import type { KanbanRepository, LoadResult, SaveResult } from './repository';
import { kanbanStateSchema } from './schema';

const STATE_KEY = 'kanban-app:state';
const BACKUP_KEY = 'kanban-app:corrupt-backup';

function isQuotaExceeded(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014)
  );
}

export class LocalStorageRepository implements KanbanRepository {
  async load(): Promise<LoadResult> {
    let raw: string | null;
    try {
      raw = window.localStorage.getItem(STATE_KEY);
    } catch (error) {
      return { kind: 'corrupt', reason: describeError(error), rawBackup: '' };
    }

    if (raw === null) return { kind: 'empty' };

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      backup(raw);
      return { kind: 'corrupt', reason: describeError(error), rawBackup: raw };
    }

    const migrated = migrate(parsed);
    if (migrated.kind === 'unsupported-version') {
      return { kind: 'unsupported-version', found: migrated.found };
    }
    if (migrated.kind === 'invalid') {
      backup(raw);
      return { kind: 'corrupt', reason: '스키마 버전 정보를 확인할 수 없습니다.', rawBackup: raw };
    }

    const result = kanbanStateSchema.safeParse(migrated.state);
    if (!result.success) {
      backup(raw);
      return {
        kind: 'corrupt',
        reason: result.error.issues[0]?.message ?? '검증 실패',
        rawBackup: raw,
      };
    }

    return { kind: 'ok', state: result.data as KanbanState };
  }

  async save(state: KanbanState): Promise<SaveResult> {
    try {
      window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return { kind: 'ok' };
    } catch (error) {
      if (isQuotaExceeded(error)) return { kind: 'quota-exceeded' };
      return { kind: 'unavailable', reason: describeError(error) };
    }
  }

  async clear(): Promise<void> {
    try {
      window.localStorage.removeItem(STATE_KEY);
      window.localStorage.removeItem(BACKUP_KEY);
    } catch {
      // 저장소에 접근할 수 없으면 지울 것도 없다.
    }
  }
}

function backup(raw: string): void {
  try {
    window.localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    // 백업 실패는 조용히 넘어간다 — 원본 손상 안내가 우선이다.
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const STORAGE_KEYS = { state: STATE_KEY, backup: BACKUP_KEY };
