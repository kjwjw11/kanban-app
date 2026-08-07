export function createId(): string {
  // randomUUID는 보안 컨텍스트에서만 노출된다(http로 연 LAN 주소 등에서는 없음).
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
