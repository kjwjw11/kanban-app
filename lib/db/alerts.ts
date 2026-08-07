export type DataAlertState =
  | { kind: 'load-error'; message: string }
  | { kind: 'write-error'; message: string };
