'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SaveOutcome } from '../../save/use-save-errand';
import RemoveModal from '../../shared/remove-modal.component';
import AddButton from '../shared/add-button.component';
import { fromDraft } from './stakeholder-draft';
import { stakeholderName } from './stakeholder-helpers';
import StakeholderItem from './stakeholder-item.component';
import StakeholderModal from './stakeholder-modal.component';
import { useStakeholderList } from './use-stakeholder-list';

interface StakeholderSectionProps {
  title: string;
  emptyText: string;
  /** The role a stakeholder added here gets. */
  role: string;
  /** Names the button for adding one, and the dialog. */
  addLabel: string;
  stakeholders: EnrichedSupportStakeholder[];
  showRoles?: boolean;
  /** Shows the stakeholders without letting them be changed. */
  locked: boolean;
}

type Dialog = { action: 'add' } | { action: 'edit' | 'remove'; stakeholder: EnrichedSupportStakeholder };

const StakeholderSection = ({
  title,
  emptyText,
  role,
  addLabel,
  stakeholders,
  showRoles,
  locked,
}: StakeholderSectionProps) => {
  const { t } = useTranslation();
  const list = useStakeholderList();
  const [dialog, setDialog] = useState<Dialog>();
  const close = () => {
    setDialog(undefined);
  };
  /** Closes the dialog once the change is saved, or turned out to be outdated; after a failure the handler may retry. */
  const closeUnlessFailed = async (saving: Promise<SaveOutcome>) => {
    if ((await saving) !== 'failed') close();
  };
  const editing = dialog?.action === 'edit' ? dialog.stakeholder : undefined;
  const nameOf = (stakeholder: EnrichedSupportStakeholder) =>
    stakeholderName(stakeholder) || t('supporterrand:details.unnamed_stakeholder');

  const menuChoices = (stakeholder: EnrichedSupportStakeholder) => [
    {
      label: t('supporterrand:details.edit'),
      icon: Pencil,
      onSelect: () => {
        setDialog({ action: 'edit', stakeholder });
      },
    },
    {
      label: t('supporterrand:details.remove'),
      icon: Trash2,
      onSelect: () => {
        setDialog({ action: 'remove', stakeholder });
      },
    },
  ];

  return (
    <section className="flex flex-col gap-16 py-24 first:pt-0 last:pb-0 border-b-1 border-divider last:border-b-0">
      <div className="flex items-center justify-between gap-12 min-h-32">
        <h3 className="text-h4-sm mb-0">{title}</h3>
        {locked ? null : (
          <AddButton
            label={addLabel}
            onClick={() => {
              setDialog({ action: 'add' });
            }}
          />
        )}
      </div>
      {stakeholders.length > 0 ?
        <ul aria-label={title} className="list-none m-0 p-0">
          {stakeholders.map((stakeholder, index) => (
            <StakeholderItem
              key={`${stakeholder.externalId ?? ''}-${String(index)}`}
              stakeholder={stakeholder}
              showRole={showRoles}
              menuChoices={locked ? undefined : menuChoices(stakeholder)}
            />
          ))}
        </ul>
      : <p className="m-0 italic text-dark-secondary">{emptyText}</p>}
      {dialog?.action === 'add' || dialog?.action === 'edit' ?
        <StakeholderModal
          title={editing ? t('supporterrand:stakeholder.edit', { name: nameOf(editing) }) : addLabel}
          stakeholder={editing}
          saving={list.saving}
          onSave={(draft) =>
            void closeUnlessFailed(
              editing ? list.replace(editing, fromDraft(draft, editing)) : list.add(fromDraft(draft, { role }))
            )
          }
          onClose={close}
        />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveModal
          title={t('supporterrand:stakeholder.remove_title', { name: nameOf(dialog.stakeholder) })}
          question={t('supporterrand:stakeholder.remove_question', { name: nameOf(dialog.stakeholder) })}
          removeLabel={t('supporterrand:stakeholder.remove')}
          saving={list.saving}
          onRemove={() => void closeUnlessFailed(list.remove(dialog.stakeholder))}
          onClose={close}
        />
      : null}
    </section>
  );
};

export default StakeholderSection;
