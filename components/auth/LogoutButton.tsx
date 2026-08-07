'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface LogoutButtonProps {
  email: string;
}

// US-3, FR-7: 로그아웃 진입점. 로그인한 사용자의 이메일을 함께 보여준다.
export function LogoutButton({ email }: LogoutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    try {
      await fetch('/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-ink-muted text-sm">{email}</span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending}
        className="rounded-card border-border text-ink-muted hover:bg-surface-muted min-h-11 border px-3 text-sm font-medium disabled:opacity-50"
      >
        로그아웃
      </button>
    </div>
  );
}
