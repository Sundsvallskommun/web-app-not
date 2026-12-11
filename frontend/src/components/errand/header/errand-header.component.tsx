'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import { isStoredErrand } from '../save/stored-errand';
import ErrandActions from './errand-actions.component';
import ErrandAssignee from './errand-assignee.component';
import ErrandMoreMenu from './errand-more-menu.component';
import ErrandPriority from './errand-priority.component';
import ErrandRegisterButton from './errand-register-button.component';
import ErrandSaveButton from './errand-save-button.component';
import ErrandSaveStatus from './errand-save-status.component';
import ErrandStatusLabel from './errand-status-label.component';
import { errandTypeOf } from './errand-type';

interface ErrandHeaderProps {
  errand?: EnrichedSupportErrand;
}

/** The bar above the errand: its type, status, priority, number and handler, and what can be done with it. */
const ErrandHeader = ({ errand }: ErrandHeaderProps) => {
  const { t } = useTranslation();
  const savedAt = errand?.modified ?? errand?.created;
  return (
    <header className="relative bg-background-content shadow-[0_2px_6px_rgba(10,12,15,0.06)] px-24 py-16 flex flex-wrap items-center gap-x-32 gap-y-16">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-14 gap-y-4">
          <h1 className="font-sans text-h4-sm md:text-h4-md mb-0 break-words">
            {errand ? errandTypeOf(errand) : t('supporterrand:new_errand')}
          </h1>
          {errand?.status ?
            <ErrandStatusLabel status={errand.status} />
          : null}
          {errand?.priority ?
            <span className="font-normal text-base">
              <span className="sr-only">{t('supporterrand:header.priority')} </span>
              <ErrandPriority priority={errand.priority} />
            </span>
          : null}
        </div>
        {errand ?
          <div className="flex flex-wrap items-center gap-x-24 gap-y-4">
            {errand.errandNumber ?
              <span>
                <span aria-hidden="true"># </span>
                <span className="sr-only">{t('supporterrand:field.errandNumber')} </span>
                {errand.errandNumber}
              </span>
            : null}
            {isStoredErrand(errand) ?
              <ErrandAssignee errand={errand} />
            : null}
          </div>
        : null}
      </div>
      {isStoredErrand(errand) ?
        <>
          <ErrandActions errand={errand} />
          <div className="ml-auto flex items-center gap-24">
            <ErrandSaveStatus savedAt={savedAt} />
            <ErrandSaveButton errand={errand} />
            <ErrandMoreMenu errand={errand} />
          </div>
        </>
      : <div className="ml-auto flex items-center gap-24">
          <ErrandSaveStatus />
          <ErrandRegisterButton />
        </div>
      }
    </header>
  );
};

export default ErrandHeader;
