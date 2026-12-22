'use client';

import { Spinner } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import ContactReasonSelect from './contact-reason-select.component';
import HandOverCategorization from './hand-over-categorization.component';
import { Notice, Section } from './hand-over-layout.component';
import { HandOverState } from './use-hand-over';

/**
 * "Så ska ärendet registreras hos mottagaren": the new errand's categorization and contact reason, from the preview of
 * the namespace chosen. Both are optional.
 */
const HandOverRegistration = ({ handover }: { handover: HandOverState }) => {
  const { t } = useTranslation();
  const { preview } = handover;

  if (preview?.state === 'loading') {
    return (
      <div className="flex items-center gap-8">
        <Spinner size={2} aria-hidden />
        <span>{t('supporterrand:hand_over.loading_preview')}</span>
      </div>
    );
  }
  if (preview?.state === 'failed') {
    return <Notice type="error">{t('supporterrand:hand_over.preview_failed')}</Notice>;
  }
  if (preview?.state !== 'loaded') return null;

  return (
    <Section title={t('supporterrand:hand_over.registration')}>
      <HandOverCategorization preview={preview.value} path={handover.labelPath} onChange={handover.setLabelPath} />
      <ContactReasonSelect
        reasons={preview.value.contactReasons}
        value={handover.contactReason}
        onChange={handover.setContactReason}
      />
    </Section>
  );
};

export default HandOverRegistration;
