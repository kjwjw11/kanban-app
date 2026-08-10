export function createId(): string {
  // randomUUID는 보안 컨텍스트에서만 노출된다(http로 연 LAN 주소 등에서는 없음).
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // getRandomValues는 randomUUID보다 지원 범위가 넓은 CSPRNG다 — Math.random()과 달리
  // 예측 불가능해서 폴백 경로에서도 ID를 추측당하지 않는다.
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return `id-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
