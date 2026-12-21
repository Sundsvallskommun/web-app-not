'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { Button, PopupMenu } from '@sk-web-gui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import ErrandCard from '../errand-card.component';
import AssignmentList from '../hand-over/assignment-list.component';
import AssignmentPanel from '../hand-over/assignment-panel.component';
import { useAssignments } from '../hand-over/use-assignments';
import { isStoredErrand } from '../save/stored-errand';
import RemoveModal from '../shared/remove-modal.component';
import ActionGroup from './action-group.component';
import CustomerActionItem from './customer-action-item.component';
import { customerActionsOf, StoredMeasure } from './measure-helpers';
import MeasureModal from './measure-modal.component';
import { useMeasureActions } from './use-measure-actions';

type Dialog = { action: 'add' | 'assignment' } | { action: 'edit' | 'remove'; measure: StoredMeasure };

/** What "Nytt" offers to start. */
const NEW_CHOICES = ['assignment', 'add'] as const;

/**
 * "Åtgärder": the uppdrag sent to verksamheter, and what the customer is asked to do, shown to them on Mina sidor.
 * Anyone may add to it on an open errand.
 */
const ErrandMeasures = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const actions = useMeasureActions('customer_actions');
  const [dialog, setDialog] = useState<Dialog>();
  const { assignments, reload } = useAssignments(errand?.id);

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
          // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
          <div className="relative">
            <PopupMenu position="under" align="end">
              <PopupMenu.Button size="md" variant="secondary" rightIcon={<Plus />}>
                {t('supporterrand:measures.new')}
              </PopupMenu.Button>
              <PopupMenu.Panel>
                <PopupMenu.Items>
                  {NEW_CHOICES.map((action) => (
                    <PopupMenu.Item key={action}>
                      <Button
                        onClick={() => {
                          setDialog({ action });
                        }}
                      >
                        {t(`supporterrand:measures.new_${action}`)}
                      </Button>
                    </PopupMenu.Item>
                  ))}
                </PopupMenu.Items>
              </PopupMenu.Panel>
            </PopupMenu>
          </div>
        : null
      }
      dialogs={
        <>
          {dialog?.action === 'assignment' && isStoredErrand(errand) ?
            <AssignmentPanel errand={errand} onSent={reload} onClose={close} />
          : null}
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
      {assignments?.length === 0 && customerActions.length === 0 ?
        <div className="flex flex-col gap-4">
          <p className="m-0 text-label-medium">{t('supporterrand:measures.empty_title')}</p>
          <p className="m-0 text-small text-dark-secondary max-w-[42rem]">{t('supporterrand:measures.empty_text')}</p>
        </div>
      : <>
          {errand?.id ?
            <AssignmentList assignments={assignments} />
          : null}
          <ActionGroup
            title={t('supporterrand:customer_actions.title')}
            count={customerActions.length}
            note={t('supporterrand:customer_actions.visible')}
            empty={t('supporterrand:customer_actions.empty')}
          >
            {customerActions.map((measure) => (
              <CustomerActionItem
                key={measure.id}
                action={measure}
                {...(editable && { onEdit: edit, onRemove: remove })}
              />
            ))}
          </ActionGroup>
        </>
      }
    </ErrandCard>
  );
};

export default ErrandMeasures;
