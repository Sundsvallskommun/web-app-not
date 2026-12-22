'use client';

import { SupportTodo } from '@data-contracts/backend/data-contracts';
import { getMyTodos } from '@services/supportmanagement/my-todos-service';
import { useCallback, useEffect, useState } from 'react';

type MyTodos = { state: 'loading' } | { state: 'failed' } | { state: 'loaded'; todos: SupportTodo[] };

/** The handler's open to-dos, read again with `reload` after a write; the ones read before stay while it reads. */
export const useMyTodos = () => {
  const [todos, setTodos] = useState<MyTodos>({ state: 'loading' });
  const [readCount, setReadCount] = useState(0);

  useEffect(() => {
    let current = true;
    getMyTodos().then(
      (read) => {
        if (current) setTodos({ state: 'loaded', todos: read });
      },
      (error: unknown) => {
        console.error('Failed to fetch my to-dos.', error);
        if (current) setTodos((previous) => (previous.state === 'loaded' ? previous : { state: 'failed' }));
      }
    );
    return () => {
      current = false;
    };
  }, [readCount]);

  const reload = useCallback(() => {
    setReadCount((count) => count + 1);
  }, []);

  /** After a write: the errand's other to-dos are written against its new version before the list is read again. */
  const setErrandVersion = useCallback((errandId: string, errandVersion: number) => {
    setTodos((previous) =>
      previous.state === 'loaded' ?
        {
          ...previous,
          todos: previous.todos.map((todo) => (todo.errandId === errandId ? { ...todo, errandVersion } : todo)),
        }
      : previous
    );
  }, []);

  return { todos, reload, setErrandVersion };
};
