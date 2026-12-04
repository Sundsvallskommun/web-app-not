'use client';

import dynamic from 'next/dynamic';
import { useId, useRef } from 'react';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';

// The editor needs a browser, so it cannot be rendered on the server.
const TextEditor = dynamic(() => import('@sk-web-gui/text-editor'), { ssr: false });

/** "Beskrivning": rich text, stored as HTML. */
const DescriptionField = ({ disabled }: { disabled?: boolean }) => {
  const { t } = useTranslation();
  const labelId = useId();
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  const latestMarkup = useRef(field.value);

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-8">
      <span id={labelId} className="text-label-medium">
        {t('supporterrand:details.description')}
      </span>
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
    </div>
  );
};

export default DescriptionField;
