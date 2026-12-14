'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { Button } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import ErrandCard from '../errand-card.component';
import RemoveModal from '../shared/remove-modal.component';
import CustomerActionItem from './customer-action-item.component';
import { customerActionsOf, StoredMeasure } from './measure-helpers';
import MeasureModal from './measure-modal.component';
import { useMeasureActions } from './use-measure-actions';

type Dialog = { action: 'add' } | { action: 'edit' | 'remove'; measure: StoredMeasure };

/** "Åtgärder": what the customer is asked to do, shown to them on Mina sidor. Anyone may change it on an open errand. */
const ErrandMeasures = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const actions = useMeasureActions('customer_actions');
  const [dialog, setDialog] = useState<Dialog>();

  const customerActions = customerActionsOf(errand);
  const editable = !!errand?.id && !isClosedErrand(errand.status);

  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (outcome: Promise<string>) => {
    if ((await outcome) !== 'failed') close();
  };
  const edit = (measure: StoredMeasure) => {
    setDialog({ action: 'edit', measure });
  };
  const remove = (measure: StoredMeasure) => {
    setDialog({ action: 'remove', measure });
  };

  return (
    <ErrandCard
      title={t('supporterrand:customer_actions.card_title')}
      action={
        editable ?
          <Button
            type="button"
            size="md"
            variant="secondary"
            onClick={() => {
              setDialog({ action: 'add' });
            }}
          >
            {t('supporterrand:customer_actions.new')}
          </Button>
        : null
      }
      dialogs={
        <>
          {dialog?.action === 'add' || dialog?.action === 'edit' ?
            <MeasureModal
              kind="customer_actions"
              measure={dialog.action === 'edit' ? dialog.measure : undefined}
              saving={actions.saving}
              onSave={(draft) =>
                void closeIfDone(dialog.action === 'edit' ? actions.change(dialog.measure, draft) : actions.add(draft))
              }
              onClose={close}
            />
          : null}
          {dialog?.action === 'remove' ?
            <RemoveModal
              title={t('supporterrand:customer_actions.remove_title')}
              question={t('supporterrand:customer_actions.remove_question', { title: dialog.measure.title ?? '' })}
              removeLabel={t('supporterrand:todos.remove')}
              saving={actions.saving}
              onRemove={() => void closeIfDone(actions.remove(dialog.measure))}
              onClose={close}
            />
          : null}
        </>
      }
    >
      <section className="flex flex-col gap-8">
        <div className="flex flex-wrap items-baseline gap-x-12">
          <h3 className="text-label-medium mb-0">{t('supporterrand:customer_actions.title')}</h3>
          <span className="text-small text-dark-secondary">{t('supporterrand:customer_actions.visible')}</span>
        </div>
        {customerActions.length > 0 ?
          <ul aria-label={t('supporterrand:customer_actions.title')} className="list-none m-0 p-0">
            {customerActions.map((measure) => (
              <CustomerActionItem
                key={measure.id}
                action={measure}
                {...(editable && { onEdit: edit, onRemove: remove })}
              />
            ))}
          </ul>
        : <p className="m-0 italic text-dark-secondary">{t('supporterrand:customer_actions.empty')}</p>}
      </section>
    </ErrandCard>
  );
};

export default ErrandMeasures;
