'use client';

import { BoardPage } from '../components/board/BoardPage';
import { KanbanProvider } from '../components/board/KanbanContext';

export default function Page() {
  return (
    <KanbanProvider>
      <BoardPage />
    </KanbanProvider>
  );
}
