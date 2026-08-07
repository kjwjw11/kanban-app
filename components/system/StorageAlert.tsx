'use client';

import type { DataAlertState } from '../../lib/db/alerts';

interface StorageAlertProps {
  alert: DataAlertState | null;
  onDismiss: () => void;
}

function alertMessage(alert: DataAlertState): string {
  switch (alert.kind) {
    case 'load-error':
      return `보드를 불러오지 못했습니다 (${alert.message}). 새로고침해 다시 시도해주세요.`;
    case 'write-error':
      return `변경 사항을 저장하지 못했습니다 (${alert.message}). 화면을 이전 상태로 되돌렸습니다.`;
  }
}

// FR-22: 서버 요청 실패를 사용자에게 명확히 표면화한다.
export function StorageAlert({ alert, onDismiss }: StorageAlertProps) {
  if (!alert) return null;

  return (
    <div
      role="alert"
      className="rounded-card border-danger bg-danger-soft text-danger flex flex-wrap items-center gap-3 border px-4 py-3 text-sm"
    >
      <p className="flex-1">{alertMessage(alert)}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded-card hover:bg-danger hover:text-accent-ink min-h-11 px-3 text-sm font-medium"
      >
        닫기
      </button>
    </div>
  );
}
