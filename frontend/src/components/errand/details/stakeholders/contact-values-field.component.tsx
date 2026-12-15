'use client';

import { Button, FormControl, FormErrorMessage, Input } from '@sk-web-gui/react';
import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { EMAIL_ADDRESS } from '../../shared/email-address';
import { StakeholderDraft } from './stakeholder-draft';

const PATTERNS = {
  emails: EMAIL_ADDRESS,
  phoneNumbers: /^\+?[\d\s-]{5,20}$/,
};

const TEXTS = {
  emails: { label: 'emails', add: 'add_email', invalid: 'invalid_email', type: 'email' },
  phoneNumbers: { label: 'phone_numbers', add: 'add_phone_number', invalid: 'invalid_phone_number', type: 'tel' },
} as const;

/** Any number of e-mail addresses or phone numbers. An empty row is left out when the stakeholder is saved. */
const ContactValuesField = ({ name }: { name: 'emails' | 'phoneNumbers' }) => {
  const { t } = useTranslation();
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<StakeholderDraft>();
  const { fields, append, remove } = useFieldArray({ control, name });
  const texts = TEXTS[name];
  const label = t(`supporterrand:stakeholder.${texts.label}`);

  return (
    <fieldset className="flex flex-col gap-8 border-0 m-0 p-0 min-w-0">
      <legend className="text-label-medium mb-8 p-0">{label}</legend>
      {fields.map((field, index) => {
        const error = errors[name]?.[index]?.value;
        const rowLabel = `${label} ${String(index + 1)}`;
        return (
          <FormControl key={field.id} id={`stakeholder-${name}-${String(index)}`} className="w-full" invalid={!!error}>
            <div className="flex gap-8 items-center">
              <Input
                className="grow"
                type={texts.type}
                aria-label={rowLabel}
                {...register(`${name}.${index}.value`, {
                  validate: (value) => {
                    const trimmed = value.trim();
                    return !trimmed || PATTERNS[name].test(trimmed) || t(`supporterrand:stakeholder.${texts.invalid}`);
                  },
                })}
              />
              <Button
                type="button"
                size="sm"
                variant="tertiary"
                showBackground={false}
                iconButton
                aria-label={t('supporterrand:stakeholder.remove_value', { value: rowLabel })}
                onClick={() => {
                  remove(index);
                }}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
            {error ?
              <FormErrorMessage>{error.message}</FormErrorMessage>
            : null}
          </FormControl>
        );
      })}
      <Button
        type="button"
        size="sm"
        variant="tertiary"
        className="self-start"
        leftIcon={<Plus aria-hidden />}
        onClick={() => {
          append({ value: '' });
        }}
      >
        {t(`supporterrand:stakeholder.${texts.add}`)}
      </Button>
    </fieldset>
  );
};

export default ContactValuesField;
