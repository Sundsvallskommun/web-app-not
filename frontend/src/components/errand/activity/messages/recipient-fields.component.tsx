'use client';

import { Button, FormControl, FormLabel, Input, Select } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { SHORT_TEXT_MAX_LENGTH } from '../../shared/text-lengths';
import RecipientList from './recipient-list.component';
import { useRecipients } from './use-recipients';

interface RecipientFieldsProps {
  /** Prefixes the fields' ids. */
  id: string;
  /** An email, else an SMS. */
  email: boolean;
  recipientState: ReturnType<typeof useRecipients>;
}

/** The recipients of a new email or SMS: a party picked, an address or number typed in, and those added so far. */
const RecipientFields = ({ id, email, recipientState }: RecipientFieldsProps) => {
  const { t } = useTranslation();
  const { recipients, setRecipients, chosen, setChosen, typed, setTyped, add } = recipientState;

  return (
    <>
      <FormControl id={`${id}-chosen`} className="w-full">
        <FormLabel>{t('supporterrand:messages.add_party')}</FormLabel>
        <div className="flex gap-8">
          <Select
            className="grow min-w-0"
            value={chosen}
            onChange={(event) => {
              setChosen(event.target.value);
            }}
          >
            <Select.Option value="">{t('supporterrand:messages.choose_party')}</Select.Option>
            {recipientState.choices.map(({ value, label }) => (
              <Select.Option key={value} value={value}>
                {label}
              </Select.Option>
            ))}
          </Select>
          <Button
            variant="secondary"
            disabled={!chosen}
            onClick={() => {
              add(chosen, 'chosen');
            }}
          >
            {t('supporterrand:messages.add')}
          </Button>
        </div>
      </FormControl>
      <FormControl id={`${id}-typed`} className="w-full">
        <FormLabel>{t(email ? 'supporterrand:messages.add_email' : 'supporterrand:messages.add_phone')}</FormLabel>
        <div className="flex gap-8">
          <Input
            className="grow min-w-0"
            type={email ? 'email' : 'tel'}
            maxLength={SHORT_TEXT_MAX_LENGTH}
            placeholder={t(
              email ? 'supporterrand:messages.email_placeholder' : 'supporterrand:messages.phone_placeholder'
            )}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              add(typed, 'typed');
            }}
          />
          <Button
            variant="secondary"
            disabled={!typed.trim()}
            onClick={() => {
              add(typed, 'typed');
            }}
          >
            {t('supporterrand:messages.add')}
          </Button>
        </div>
      </FormControl>
      <RecipientList
        recipients={recipients}
        error={recipientState.error}
        onRemove={(recipient) => {
          setRecipients((current) => current.filter((other) => other !== recipient));
        }}
      />
    </>
  );
};

export default RecipientFields;
