'use client';

import { FormControl, FormHelperText, FormLabel, Textarea } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface HandOverMessageProps {
  value: string;
  onChange: (message: string) => void;
}

/** "Meddelande till mottagaren": written in an internal conversation on the errand the verksamhet receives. Optional. */
const HandOverMessage = ({ value, onChange }: HandOverMessageProps) => {
  const { t } = useTranslation();
  return (
    <FormControl id="hand-over-message" className="w-full">
      <FormLabel>{t('supporterrand:hand_over.message')}</FormLabel>
      <Textarea
        className="w-full"
        rows={4}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <FormHelperText>{t('supporterrand:hand_over.message_hint')}</FormHelperText>
    </FormControl>
  );
};

export default HandOverMessage;
