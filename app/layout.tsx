import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: '칸반 보드',
  description: '이메일로 로그인해 사용하는 개인용 칸반 보드',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-canvas text-ink min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
