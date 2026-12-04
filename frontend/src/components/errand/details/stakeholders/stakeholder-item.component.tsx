'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';
import { Label } from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import ItemMenu, { ItemMenuChoice } from '../shared/item-menu.component';
import { stakeholderAddress, stakeholderContact, stakeholderName, stakeholderNumber } from './stakeholder-helpers';

interface StakeholderItemProps {
  stakeholder: EnrichedSupportStakeholder;
  showRole?: boolean;
  menuChoices?: ItemMenuChoice[];
}

const StakeholderItem = ({ stakeholder, showRole = false, menuChoices }: StakeholderItemProps) => {
  const { t } = useTranslation();
  const roles = useMetadataStore((store) => store.supportMetadata?.roles);
  const role = roles?.find(({ name }) => name === stakeholder.role)?.displayName ?? stakeholder.role;
  const name = stakeholderName(stakeholder) || t('supporterrand:details.unnamed_stakeholder');
  const number = stakeholderNumber(stakeholder);
  const address = stakeholderAddress(stakeholder);
  const contact = stakeholderContact(stakeholder);
  return (
    <li className="flex items-start gap-8 py-12 first:pt-0 last:pb-0 border-b-1 border-divider last:border-b-0">
      <div className="grow min-w-0 flex flex-col gap-4 break-words">
        <div className="flex flex-wrap items-baseline gap-8">
          <strong>{name}</strong>
          {number ?
            <span className="text-small text-dark-secondary">{number}</span>
          : null}
          {showRole && role ?
            <Label rounded inverted>
              {role}
            </Label>
          : null}
        </div>
        {address ?
          <span className="text-small">{address}</span>
        : null}
        {contact ?
          <span className="text-small">{contact}</span>
        : null}
      </div>
      {menuChoices ?
        <ItemMenu label={t('supporterrand:details.more_choices', { name })} choices={menuChoices} />
      : null}
    </li>
  );
};

export default StakeholderItem;
