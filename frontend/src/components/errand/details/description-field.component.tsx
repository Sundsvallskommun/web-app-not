'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';
import UnsavedMarker from '../form/unsaved-marker.component';
import { useAutosave } from '../save/use-autosave';

// The editor needs a browser, so it cannot be rendered on the server.
const TextEditor = dynamic(() => import('@sk-web-gui/text-editor'), { ssr: false });

/** How long typing must pause before the description is saved, in ms. */
const TYPING_PAUSE = 1000;

/** "Beskrivning": rich text, stored as HTML. A stored errand saves it once the handler pauses typing. */
const DescriptionField = ({ disabled }: { disabled?: boolean }) => {
  const { t } = useTranslation();
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  const latestMarkup = useRef(field.value);
  useAutosave('description', { delay: TYPING_PAUSE });

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0 flex flex-col gap-8">
      <legend className="p-0 mb-8 text-label-medium flex items-center gap-8">
        {t('supporterrand:details.description')}
        <UnsavedMarker name="description" />
      </legend>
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
