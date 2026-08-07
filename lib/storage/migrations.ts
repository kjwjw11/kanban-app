import { SCHEMA_VERSION } from '../domain/types';

type Migration = (raw: unknown) => unknown;

/** 1 → 2 이후 추가. 현재는 비어 있다. */
const MIGRATIONS: Record<number, Migration> = {};

export type MigrationResult =
  | { kind: 'ok'; state: unknown }
  | { kind: 'unsupported-version'; found: number }
  | { kind: 'invalid' };

function readVersion(raw: unknown): number | null {
  if (typeof raw !== 'object' || raw === null || !('schemaVersion' in raw)) return null;
  const version = (raw as { schemaVersion: unknown }).schemaVersion;
  return typeof version === 'number' && Number.isInteger(version) ? version : null;
}

export function migrate(raw: unknown): MigrationResult {
  const found = readVersion(raw);
  if (found === null) return { kind: 'invalid' };
  if (found > SCHEMA_VERSION) return { kind: 'unsupported-version', found };

  let state = raw;
  for (let version = found; version < SCHEMA_VERSION; version += 1) {
    const step = MIGRATIONS[version];
    if (!step) return { kind: 'invalid' };
    state = step(state);
  }

  return { kind: 'ok', state };
}
