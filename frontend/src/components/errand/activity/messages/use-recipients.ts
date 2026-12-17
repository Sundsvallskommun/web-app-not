'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  defaultRecipient,
  hasRecipients,
  NewMessageType,
  recipientChoices,
  recipientProblem,
  toRecipient,
} from './message-helpers';

/** The primary stakeholder's address or number to start from; none for a channel with recipients of its own. */
export const startingRecipients = (stakeholders: EnrichedSupportStakeholder[], type: NewMessageType): string[] => {
  if (!hasRecipients(type)) return [];
  const recipient = defaultRecipient(stakeholders, type);
  return recipient ? [toRecipient(type, recipient)] : [];
};

/** The recipients of a new email or SMS: those added, the party chosen and the address typed, and what is wrong. */
export const useRecipients = (stakeholders: EnrichedSupportStakeholder[], firstType: NewMessageType) => {
  const { t } = useTranslation();
  const [recipients, setRecipients] = useState<string[]>(() => startingRecipients(stakeholders, firstType));
  const [chosen, setChosen] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();

  /** Starts over for the channel. */
  const restart = (type: NewMessageType) => {
    setRecipients(startingRecipients(stakeholders, type));
    setChosen('');
    setTyped('');
    setError(undefined);
  };

  /** Adds the recipient when it can be; `fromField` clears the field it came from. */
  const add = (type: NewMessageType, value: string, fromField: 'chosen' | 'typed') => {
    if (!hasRecipients(type)) return;
    const problem = recipientProblem(type, value, recipients);
    if (problem) {
      setError(t(`supporterrand:messages.recipient_${problem}`));
      return;
    }
    setRecipients((current) => [...current, toRecipient(type, value)]);
    setError(undefined);
    if (fromField === 'chosen') setChosen('');
    else setTyped('');
  };

  /** The parties' addresses or numbers not yet added. */
  const choicesFor = (type: NewMessageType) =>
    hasRecipients(type) ?
      recipientChoices(stakeholders, type).filter(({ value }) => !recipients.includes(toRecipient(type, value)))
    : [];

  return { recipients, setRecipients, chosen, setChosen, typed, setTyped, error, setError, restart, add, choicesFor };
};
