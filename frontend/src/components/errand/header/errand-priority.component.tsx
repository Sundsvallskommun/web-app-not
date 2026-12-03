'use client';

import { EnrichedSupportErrandPriorityEnum, SupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

type Priority = EnrichedSupportErrandPriorityEnum | SupportErrandPriorityEnum;

const DOT_COLORS: Record<Priority, string> = {
  [EnrichedSupportErrandPriorityEnum.HIGH]: 'bg-error-surface-primary',
  [EnrichedSupportErrandPriorityEnum.MEDIUM]: 'bg-warning-surface-primary',
  [EnrichedSupportErrandPriorityEnum.LOW]: 'bg-success-surface-primary',
};

/** The errand's priority: a coloured dot and its name. */
const ErrandPriority = ({ priority }: { priority: Priority }) => {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-8 whitespace-nowrap">
      <span aria-hidden="true" className={`inline-block w-8 h-8 rounded-full ${DOT_COLORS[priority]}`} />
      {t(`supporterrand:priority.${priority}`)}
    </span>
  );
};

export default ErrandPriority;
