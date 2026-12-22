'use client';

import { Checkbox } from '@sk-web-gui/react';
import { ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import ItemMenu, { ItemMenuChoice } from '../../details/shared/item-menu.component';
import { isDone, StoredMeasure, todoDate } from '../../measures/measure-helpers';
interface TodoItemProps {
  todo: StoredMeasure;
  /** The responsible handler's name, or their username while the names are fetched. */
  responsibleName?: string;
  /** Shown under the title in place of when it is due and who is to do it, where it is shown outside its errand. */
  meta?: ReactNode;
  /** Left out on a closed errand, whose to-dos cannot be changed. The menu offers the choices given. */
  actions?: {
    /** A to-do write is on its way; ticking waits for it. */
    saving: boolean;
    onToggle: (todo: StoredMeasure) => void;
    onOpen?: (todo: StoredMeasure) => void;
    onEdit?: (todo: StoredMeasure) => void;
    onRemove?: (todo: StoredMeasure) => void;
  };
}

/** One to-do: ticked off when done, with when it is due and who is to do it. */
const TodoItem = ({ todo, responsibleName, meta, actions }: TodoItemProps) => {
  const { t } = useTranslation();
  const title = todo.title ?? '';
  const date = todoDate(todo);
  const details = [date ? t(`supporterrand:todos.${date.kind}`, { date: date.date }) : undefined, responsibleName]
    .filter(Boolean)
    .join(' · ');
  const choice = (label: string, icon: ItemMenuChoice['icon'], onSelect?: (todo: StoredMeasure) => void) =>
    onSelect ?
      [
        {
          label,
          icon,
          onSelect: () => {
            onSelect(todo);
          },
        },
      ]
    : [];
  const choices = [
    ...choice(t('supporterrand:todos.open_errand'), ArrowRight, actions?.onOpen),
    ...choice(t('supporterrand:todos.edit'), Pencil, actions?.onEdit),
    ...choice(t('supporterrand:todos.remove'), Trash2, actions?.onRemove),
  ];
  return (
    <li className="flex items-start gap-8 py-8">
      <div className="grow min-w-0 flex flex-col gap-4 break-words">
        <Checkbox
          checked={isDone(todo)}
          disabled={!actions || actions.saving}
          onChange={() => {
            actions?.onToggle(todo);
          }}
        >
          {title}
        </Checkbox>
        {meta || details ?
          <span className="text-small text-dark-secondary pl-32">{meta ?? details}</span>
        : null}
      </div>
      {choices.length > 0 ?
        <ItemMenu label={t('supporterrand:todos.more_choices', { title })} choices={choices} />
      : null}
    </li>
  );
};

export default TodoItem;
