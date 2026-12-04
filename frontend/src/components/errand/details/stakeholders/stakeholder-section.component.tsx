'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';

import AddButton from '../shared/add-button.component';
import { ItemMenuChoice } from '../shared/item-menu.component';
import StakeholderItem from './stakeholder-item.component';

interface StakeholderSectionProps {
  title: string;
  emptyText: string;
  stakeholders: EnrichedSupportStakeholder[];
  showRoles?: boolean;
  /** Names the button for adding one; left out for no button. */
  addLabel?: string;
  /** What the menu of every stakeholder offers; left out for no menu. */
  menuChoices?: ItemMenuChoice[];
}

const StakeholderSection = ({
  title,
  emptyText,
  stakeholders,
  showRoles,
  addLabel,
  menuChoices,
}: StakeholderSectionProps) => (
  <section className="flex flex-col gap-16 py-24 first:pt-0 last:pb-0 border-b-1 border-divider last:border-b-0">
    <div className="flex items-center justify-between gap-12 min-h-32">
      <h3 className="text-h4-sm mb-0">{title}</h3>
      {addLabel ?
        <AddButton label={addLabel} />
      : null}
    </div>
    {stakeholders.length > 0 ?
      <ul aria-label={title} className="list-none m-0 p-0">
        {stakeholders.map((stakeholder, index) => (
          <StakeholderItem
            key={`${stakeholder.externalId ?? ''}-${index}`}
            stakeholder={stakeholder}
            showRole={showRoles}
            menuChoices={menuChoices}
          />
        ))}
      </ul>
    : <p className="m-0 italic text-dark-secondary">{emptyText}</p>}
  </section>
);

export default StakeholderSection;
