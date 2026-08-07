// NFR-6: Supabase 원본 오류(내부 구조·사유)를 그대로 노출하지 않고 정의된 메시지로 매핑한다.

const GENERIC_LOGIN_ERROR = '이메일 또는 비밀번호가 올바르지 않습니다.';

// FR-6, SC-4: "이메일 미존재"와 "비밀번호 불일치"를 구분하지 않는다.
export function toLoginErrorMessage(): string {
  return GENERIC_LOGIN_ERROR;
}

// FR-3, SC-3: 중복 이메일 가입 시도를 명확히 안내한다.
// Supabase AuthError는 안정적인 error.code를 제공한다 — 메시지 문자열 짐작(예: "email"이
// 포함되면 형식 오류로 간주)은 "email rate limit exceeded"처럼 다른 원인의 오류에도
// "email"이 들어있어 오분류를 일으키므로, code를 우선 사용하고 메시지 매칭은 보조 수단으로만 쓴다.
export function toSignupErrorMessage(error: { message?: string; code?: string }): string {
  switch (error.code) {
    case 'user_already_exists':
    case 'email_exists':
      return '이미 가입된 이메일입니다.';
    case 'email_address_invalid':
      return '이메일 형식이 올바르지 않습니다.';
    case 'weak_password':
      return '비밀번호가 너무 약합니다. 다른 비밀번호를 사용해주세요.';
    case 'over_email_send_rate_limit':
      return '이메일 발송 횟수 제한에 도달했습니다. 잠시 후 다시 시도해주세요.';
  }

  const message = error.message?.toLowerCase() ?? '';
  if (message.includes('already registered') || message.includes('already exists')) {
    return '이미 가입된 이메일입니다.';
  }
  if (message.includes('rate limit')) {
    return '이메일 발송 횟수 제한에 도달했습니다. 잠시 후 다시 시도해주세요.';
  }
  if (message.includes('password')) {
    return '비밀번호는 8자 이상이어야 합니다.';
  }
  if (message.includes('email') && message.includes('invalid')) {
    return '이메일 형식이 올바르지 않습니다.';
  }
  return '회원가입에 실패했습니다. 잠시 후 다시 시도해주세요.';
}
