'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

interface ErrandHeaderProps {
  errand?: EnrichedSupportErrand;
}

/** The bar above the errand: what the errand is and, later, its status, handler and actions. */
const ErrandHeader = ({ errand }: ErrandHeaderProps) => {
  const { t } = useTranslation();
  return (
    <header className="relative z-10 bg-background-content shadow-[0_2px_6px_rgba(10,12,15,0.06)] px-24 py-16 flex flex-wrap items-center gap-x-32 gap-y-16">
      <div className="flex flex-col gap-4">
        <h1 className="text-h4-sm md:text-h4-md mb-0 break-words">
          {errand ? (errand.title ?? errand.errandNumber) : t('supporterrand:new_errand')}
        </h1>
        {errand?.errandNumber ?
          <p className="m-0">
            <span aria-hidden="true"># </span>
            <span className="sr-only">{t('supporterrand:field.errandNumber')} </span>
            {errand.errandNumber}
          </p>
        : null}
      </div>
    </header>
  );
};

export default ErrandHeader;
