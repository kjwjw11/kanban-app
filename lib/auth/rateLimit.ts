// 인증 엔드포인트(로그인/회원가입)의 무차별 대입·계정 스터핑을 억제하기 위한 요청 카운터.
//
// 이 프로젝트는 별도 인프라(Redis 등) 없이 배포되므로 서버리스 함수 인스턴스의
// 메모리에 카운터를 둔다. 인스턴스가 콜드 스타트되거나 요청이 다른 리전/인스턴스로
// 라우팅되면 카운터가 초기화되므로 완벽한 전역 제한은 아니다 — 단순 스크립트 공격의
// 비용을 높이는 1차 방어선이며, Supabase 프로젝트 자체의 Auth rate limit과 함께
// 동작한다. 여러 인스턴스에 걸친 엄격한 제한이 필요해지면 Upstash Redis 같은
// 공유 스토어 기반 리미터로 교체할 것.

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// 버킷이 무한정 쌓이지 않도록, 새 키가 추가될 때 이 개수를 넘으면 만료된 항목을 정리한다.
const SWEEP_THRESHOLD = 5000;

function sweepExpired(now: number) {
  if (buckets.size < SWEEP_THRESHOLD) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
}

export function checkRateLimit(key: string, maxAttempts: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    sweepExpired(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: maxAttempts - 1 };
  }

  if (bucket.count >= maxAttempts) {
    return { success: false, remaining: 0 };
  }

  bucket.count += 1;
  return { success: true, remaining: maxAttempts - bucket.count };
}

// Vercel은 클라이언트 IP를 x-forwarded-for로 전달한다 (첫 번째 값이 실제 클라이언트).
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0]!.trim();
  return 'unknown';
}
