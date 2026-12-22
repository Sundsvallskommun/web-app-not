'use client';

import { formatMeasureDate } from '@components/errand/measures/measure-helpers';
import { SupportTodo } from '@data-contracts/backend/data-contracts';
import { Link } from '@sk-web-gui/react';
import NextLink from 'next/link';
import { Fragment, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { isOverdue, TodoGroup } from './todo-groups';

interface TodoMetaProps {
  todo: SupportTodo;
  group: TodoGroup;
}

/** Under a to-do on Mitt arbete: whether it is late, when it is due past tomorrow, and its errand. */
const TodoMeta = ({ todo, group }: TodoMetaProps) => {
  const { t } = useTranslation();
  const dueAt = todo.measure.dueAt;
  const parts: { key: string; node: ReactNode }[] = [];
  if (dueAt && isOverdue(todo)) {
    parts.push({
      key: 'overdue',
      node: <span className="font-bold">{t('dashboard:todos.overdue', { date: formatMeasureDate(dueAt) })}</span>,
    });
  } else if (dueAt && group === 'later') {
    parts.push({ key: 'due', node: t('supporterrand:todos.due', { date: formatMeasureDate(dueAt) }) });
  }
  if (todo.errandNumber) {
    parts.push({
      key: 'errand',
      node: (
        <>
          {t('dashboard:todos.errand')}{' '}
          <Link as={NextLink} href={`/arende/${encodeURIComponent(todo.errandNumber)}`}>
            {todo.errandNumber}
          </Link>
        </>
      ),
    });
  }
  if (parts.length === 0) return null;
  return (
    <>
      {parts.map(({ key, node }, index) => (
        <Fragment key={key}>
          {index > 0 ? ' · ' : null}
          {node}
        </Fragment>
      ))}
    </>
  );
};

export default TodoMeta;
