'use client';

import { FormControl, FormLabel, Select } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface ContactReasonSelectProps {
  reasons: string[];
  value: string;
  onChange: (reason: string) => void;
}

/** "Kontaktorsak" for the errand the namespace receives: optional, and left out when the namespace has none. */
const ContactReasonSelect = ({ reasons, value, onChange }: ContactReasonSelectProps) => {
  const { t } = useTranslation();
  if (reasons.length === 0) return null;

  return (
    <FormControl id="hand-over-contact-reason" className="w-full md:w-1/2">
      <FormLabel>{t('supporterrand:hand_over.contact_reason')}</FormLabel>
      <Select
        className="w-full"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        <Select.Option value="">{t('supporterrand:hand_over.choose_contact_reason')}</Select.Option>
        {reasons.map((reason) => (
          <Select.Option key={reason} value={reason}>
            {reason}
          </Select.Option>
        ))}
      </Select>
    </FormControl>
  );
};

export default ContactReasonSelect;
