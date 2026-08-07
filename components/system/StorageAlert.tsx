'use client';

import type { StorageAlertState } from '../../lib/storage/alerts';

interface StorageAlertProps {
  alert: StorageAlertState | null;
  tabChanged: boolean;
  onDismissAlert: () => void;
  onDismissTabChanged: () => void;
  onReset: () => void;
}

function alertMessage(alert: StorageAlertState): string {
  switch (alert.kind) {
    case 'corrupt':
      return `저장된 데이터가 손상되어 읽을 수 없습니다 (${alert.reason}). 원본은 백업되었으며, 초기화하면 새 보드로 다시 시작할 수 있습니다.`;
    case 'unsupported-version':
      return `이 데이터는 더 최신 버전의 앱(스키마 v${alert.found})에서 저장되었습니다. 이 세션에서는 안전하게 불러올 수 없습니다.`;
    case 'quota-exceeded':
      return '저장 공간이 부족해 마지막 변경 사항이 저장되지 않았습니다. 화면은 이전 상태로 되돌렸습니다.';
    case 'unavailable':
      return `저장소를 사용할 수 없어 변경 사항이 이 세션에서만 유지됩니다 (${alert.reason}).`;
  }
}

// FR-45~47, SC-9: 저장 계층 문제를 사용자에게 명확히 표면화한다.
export function StorageAlert({
  alert,
  tabChanged,
  onDismissAlert,
  onDismissTabChanged,
  onReset,
}: StorageAlertProps) {
  if (!alert && !tabChanged) return null;

  return (
    <div className="flex flex-col gap-2">
      {alert && (
        <div
          role="alert"
          className="rounded-card border-danger bg-danger-soft text-danger flex flex-wrap items-center gap-3 border px-4 py-3 text-sm"
        >
          <p className="flex-1">{alertMessage(alert)}</p>
          <div className="flex gap-2">
            {alert.kind === 'corrupt' && (
              <button
                type="button"
                onClick={onReset}
                className="rounded-card border-danger hover:bg-danger hover:text-accent-ink min-h-11 border px-3 text-sm font-medium"
              >
                초기화
              </button>
            )}
            <button
              type="button"
              onClick={onDismissAlert}
              className="rounded-card hover:bg-danger hover:text-accent-ink min-h-11 px-3 text-sm font-medium"
            >
              닫기
            </button>
          </div>
        </div>
      )}

      {tabChanged && (
        <div
          role="status"
          className="rounded-card border-warn bg-warn-soft text-warn flex flex-wrap items-center gap-3 border px-4 py-3 text-sm"
        >
          <p className="flex-1">
            다른 탭에서 보드가 변경되었습니다. 최신 내용을 보려면 새로고침하세요.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-card border-warn hover:bg-warn hover:text-accent-ink min-h-11 border px-3 text-sm font-medium"
            >
              새로고침
            </button>
            <button
              type="button"
              onClick={onDismissTabChanged}
              className="rounded-card hover:bg-warn hover:text-accent-ink min-h-11 px-3 text-sm font-medium"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
