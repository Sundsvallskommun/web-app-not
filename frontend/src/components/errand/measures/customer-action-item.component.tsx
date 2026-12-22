'use client';

import { Label } from '@sk-web-gui/react';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu from '../details/shared/item-menu.component';
import ActionCard from './action-card.component';
import { formatMeasureDate, isDone, StoredMeasure } from './measure-helpers';

interface CustomerActionItemProps {
  action: StoredMeasure;
  /** Left out on a closed errand, whose actions cannot be changed. */
  onEdit?: (action: StoredMeasure) => void;
  onRemove?: (action: StoredMeasure) => void;
}

/** One action for the customer, with when it was sent to Mina sidor and whether the customer has done it. */
const CustomerActionItem = ({ action, onEdit, onRemove }: CustomerActionItemProps) => {
  const { t } = useTranslation();
  const title = action.title ?? '';
  return (
    <ActionCard
      title={title}
      facts={[
        action.created && t('supporterrand:customer_actions.sent_on', { date: formatMeasureDate(action.created) }),
      ]}
      status={
        isDone(action) ?
          <Label rounded color="gronsta" className="whitespace-nowrap">
            {t('supporterrand:customer_actions.done')}
          </Label>
        : null
      }
      menu={
        onEdit && onRemove ?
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
        : null
      }
    />
  );
};

export default CustomerActionItem;
