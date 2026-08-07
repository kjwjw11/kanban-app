export type StorageAlertState =
  | { kind: 'corrupt'; reason: string }
  | { kind: 'unsupported-version'; found: number }
  | { kind: 'quota-exceeded' }
  | { kind: 'unavailable'; reason: string };
