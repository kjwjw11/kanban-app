import { redirect } from 'next/navigation';
import { BoardPage } from '../components/board/BoardPage';
import { KanbanProvider } from '../components/board/KanbanContext';
import { createClient } from '../lib/supabase/server';

// FR-9: 미인증 사용자는 middleware가 이미 /login으로 리다이렉트하지만,
// 여기서도 한 번 더 확인해 방어 계층을 이중화한다.
export default async function Page() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  return (
    <KanbanProvider>
      <BoardPage email={user.email ?? ''} />
    </KanbanProvider>
  );
}
