'use client';

import { FormControl, FormLabel, Select, Spinner } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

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
      <p className="m-0 flex items-center gap-8">
        <Spinner size={2} /> {t('supporterrand:hand_over.loading_preview')}
      </p>
    );
  }
  if (preview?.state === 'failed') {
    return <Notice type="error">{t('supporterrand:hand_over.preview_failed')}</Notice>;
  }
  if (preview?.state !== 'loaded') return null;

  return (
    <Section title={t('supporterrand:hand_over.registration')}>
      <HandOverCategorization preview={preview.value} path={handover.labelPath} onChange={handover.setLabelPath} />
      {preview.value.contactReasons.length > 0 ?
        <FormControl id="hand-over-contact-reason" className="w-full md:w-1/2">
          <FormLabel>{t('supporterrand:hand_over.contact_reason')}</FormLabel>
          <Select
            className="w-full"
            value={handover.contactReason}
            onChange={(event) => {
              handover.setContactReason(event.target.value);
            }}
          >
            <Select.Option value="">{t('supporterrand:hand_over.choose_contact_reason')}</Select.Option>
            {preview.value.contactReasons.map((reason) => (
              <Select.Option key={reason} value={reason}>
                {reason}
              </Select.Option>
            ))}
          </Select>
        </FormControl>
      : null}
    </Section>
  );
};

export default HandOverRegistration;
