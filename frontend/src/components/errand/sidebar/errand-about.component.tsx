'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { handlingDaysOf } from './handling-days';

const EMPTY_VALUE = '–';

const AboutField = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-4">
    <dt className="text-small text-dark-secondary">{label}</dt>
    <dd className="m-0">{children}</dd>
  </div>
);

/** When the errand was registered, through which channel, and how many days it has been handled. */
const ErrandAbout = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const handlingDays = errand ? handlingDaysOf(errand) : undefined;
  return (
    <dl className="grid grid-cols-2 gap-x-24 gap-y-24 m-0">
      <AboutField label={t('supporterrand:about.registered')}>
        {errand?.created ? dayjs(errand.created).format('YYYY-MM-DD, HH.mm') : EMPTY_VALUE}
      </AboutField>
      <AboutField label={t('supporterrand:about.channel')}>
        {errand?.channel ? t(`supporterrand:channel.${errand.channel}`, { defaultValue: errand.channel }) : EMPTY_VALUE}
      </AboutField>
      <AboutField label={t('supporterrand:about.handling_time')}>
        {handlingDays === undefined ? EMPTY_VALUE : t('supporterrand:about.days', { count: handlingDays })}
      </AboutField>
    </dl>
  );
};

export default ErrandAbout;
