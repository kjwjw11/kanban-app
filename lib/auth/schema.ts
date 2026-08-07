import { z } from 'zod';

// FR-1, FR-2: 이메일 형식 검증 + 비밀번호 최소 8자.
export const authSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, '이메일을 입력하세요.')
    .email('이메일 형식이 올바르지 않습니다.'),
  password: z.string().min(8, '비밀번호는 8자 이상이어야 합니다.'),
});

export type AuthInput = z.infer<typeof authSchema>;

export type AuthFieldErrors = Partial<Record<keyof AuthInput, string>>;

export function formatAuthFieldErrors(error: z.ZodError<AuthInput>): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if ((field === 'email' || field === 'password') && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}
