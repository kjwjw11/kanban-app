import type { KanbanState } from '../domain/types';

export interface KanbanRepository {
  load(): Promise<LoadResult>;
  save(state: KanbanState): Promise<SaveResult>;
  clear(): Promise<void>;
}

export type LoadResult =
  | { kind: 'ok'; state: KanbanState }
  | { kind: 'empty' }
  | { kind: 'corrupt'; reason: string; rawBackup: string }
  | { kind: 'unsupported-version'; found: number };

export type SaveResult =
  { kind: 'ok' } | { kind: 'quota-exceeded' } | { kind: 'unavailable'; reason: string };
