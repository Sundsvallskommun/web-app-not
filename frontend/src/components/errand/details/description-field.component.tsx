'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';

// The editor needs a browser, so it cannot be rendered on the server.
const TextEditor = dynamic(() => import('@sk-web-gui/text-editor'), { ssr: false });

/** "Beskrivning": rich text, stored as HTML. */
const DescriptionField = ({ disabled }: { disabled?: boolean }) => {
  const { t } = useTranslation();
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  const latestMarkup = useRef(field.value);

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0 flex flex-col gap-8">
      <legend className="p-0 mb-8 text-label-medium">{t('supporterrand:details.description')}</legend>
      <TextEditor
        className="errand-description-editor w-full"
        disableToolbar
        readOnly={disabled}
        value={{ markup: field.value }}
        onChange={(event) => {
          latestMarkup.current = event.target.value.markup ?? '';
        }}
        // Called right after onChange. The editor also rewrites the markup it is given, which is not a change by the user.
        onTextChange={(_delta, _previous, source) => {
          if (source === 'user') field.onChange(latestMarkup.current);
        }}
      />
    </fieldset>
  );
};

export default DescriptionField;
