'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthFieldErrors } from '../../lib/auth/schema';

export function SignupForm() {
  const router = useRouter();
  const emailId = useId();
  const passwordId = useId();
  const emailErrorId = `${emailId}-error`;
  const passwordErrorId = `${passwordId}-error`;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setNotice(null);
    setPending(true);

    try {
      const response = await fetch('/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        if (data.error) setFormError(data.error);
        return;
      }

      if (data.confirmed) {
        router.push('/');
        router.refresh();
      } else {
        // 이메일 확인이 켜져 있는 프로젝트에서는 즉시 세션이 발급되지 않는다.
        setNotice('가입 확인 이메일을 발송했습니다. 이메일을 확인한 뒤 로그인해주세요.');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4">
      <h1 className="text-ink text-2xl font-bold">회원가입</h1>

      <div className="flex flex-col gap-1">
        <label htmlFor={emailId} className="text-ink-muted text-sm font-medium">
          이메일
        </label>
        <input
          id={emailId}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="rounded-card border-border text-ink min-h-11 border px-3 py-2 text-sm"
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? emailErrorId : undefined}
        />
        {fieldErrors.email && (
          <p id={emailErrorId} className="text-danger text-xs">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={passwordId} className="text-ink-muted text-sm font-medium">
          비밀번호
        </label>
        <input
          id={passwordId}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="rounded-card border-border text-ink min-h-11 border px-3 py-2 text-sm"
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
        />
        {fieldErrors.password && (
          <p id={passwordErrorId} className="text-danger text-xs">
            {fieldErrors.password}
          </p>
        )}
      </div>

      {formError && (
        <p role="alert" className="text-danger text-sm">
          {formError}
        </p>
      )}
      {notice && (
        <p role="status" className="text-ink-muted text-sm">
          {notice}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-card bg-accent text-accent-ink min-h-11 px-4 text-sm font-medium hover:opacity-90 disabled:opacity-50"
      >
        {pending ? '가입 중...' : '가입하기'}
      </button>

      <p className="text-ink-muted text-sm">
        이미 계정이 있나요?{' '}
        <a href="/login" className="text-accent font-medium hover:underline">
          로그인
        </a>
      </p>
    </form>
  );
}
