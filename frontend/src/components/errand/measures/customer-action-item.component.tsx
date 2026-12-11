'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu from '../details/shared/item-menu.component';
import { formatMeasureDate, StoredMeasure } from './measure-helpers';

interface CustomerActionItemProps {
  action: StoredMeasure;
  /** Left out on a closed errand, whose actions cannot be changed. */
  onEdit?: (action: StoredMeasure) => void;
  onRemove?: (action: StoredMeasure) => void;
}

/** One action for the customer, with when it was created. */
const CustomerActionItem = ({ action, onEdit, onRemove }: CustomerActionItemProps) => {
  const { t } = useTranslation();
  const title = action.title ?? '';
  return (
    <li className="flex items-start gap-8 py-12 border-b-1 border-divider last:border-b-0">
      <div className="grow min-w-0 flex flex-col gap-4 break-words">
        <span>{title}</span>
        {action.created ?
          <span className="text-small text-dark-secondary">
            {t('supporterrand:customer_actions.created', { date: formatMeasureDate(action.created) })}
          </span>
        : null}
      </div>
      {onEdit && onRemove ?
        <ItemMenu
          label={t('supporterrand:todos.more_choices', { title })}
          choices={[
            {
              label: t('supporterrand:todos.edit'),
              icon: Pencil,
              onSelect: () => {
                onEdit(action);
              },
            },
            {
              label: t('supporterrand:todos.remove'),
              icon: Trash2,
              onSelect: () => {
                onRemove(action);
              },
            },
          ]}
        />
      : null}
    </li>
  );
};

export default CustomerActionItem;
