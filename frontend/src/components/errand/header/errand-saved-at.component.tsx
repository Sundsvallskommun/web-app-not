'use client';

import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { formatSavedAt } from './format-saved-at';

/** A tick and when the errand was last saved. */
const ErrandSavedAt = ({ savedAt }: { savedAt: string }) => {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-6 text-small text-success-text-primary whitespace-nowrap">
      <Check size={16} aria-hidden="true" />
      {t('supporterrand:header.saved', { when: formatSavedAt(savedAt) })}
    </span>
  );
};

export default ErrandSavedAt;
