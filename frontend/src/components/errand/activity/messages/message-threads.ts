import {
  EnrichedSupportStakeholder,
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum,
} from '@data-contracts/backend/data-contracts';

import { stakeholderName } from '../../details/stakeholders/stakeholder-helpers';

export interface MessageThread {
  /** The first message's id. */
  id: string;
  type: MessageType;
  /** The first message's subject; only emails have one. */
  subject?: string;
  /** Oldest first. */
  messages: SupportCommunication[];
  latest: SupportCommunication;
  unread: number;
  attachments: number;
  /** The email addresses and phone numbers of the other side, as written in the messages. */
  counterparts: string[];
}

export const isUnread = ({ direction, viewed }: SupportCommunication): boolean =>
  direction === SupportCommunicationDirectionEnum.INBOUND && !viewed;

const header = (message: SupportCommunication, name: string): string[] => message.emailHeaders?.[name] ?? [];

/** Every message id an email names: its own, the one it answers and those before. */
const emailKeys = (message: SupportCommunication): string[] => [
  ...header(message, 'MESSAGE_ID'),
  ...header(message, 'IN_REPLY_TO'),
  ...header(message, 'REFERENCES'),
];

/** Emails that name the same message id end up in one group. */
const groupEmails = (emails: SupportCommunication[]): SupportCommunication[][] => {
  const groupOfKey = new Map<string, number>();
  const groups: SupportCommunication[][] = [];
  emails.forEach((email) => {
    const keys = emailKeys(email);
    const joined = [...new Set(keys.map((key) => groupOfKey.get(key)).filter((index) => index !== undefined))];
    const [target, ...merged] = joined;
    const index = target ?? groups.push([]) - 1;
    const group = groups[index] ?? [];
    merged.forEach((other) => {
      group.push(...(groups[other] ?? []));
      groups[other] = [];
      groupOfKey.forEach((value, key) => {
        if (value === other) groupOfKey.set(key, index);
      });
    });
    group.push(email);
    keys.forEach((key) => groupOfKey.set(key, index));
  });
  return groups.filter((group) => group.length > 0);
};

const bySent = (first: SupportCommunication, second: SupportCommunication): number =>
  (first.sent ?? '').localeCompare(second.sent ?? '');

const counterpartsOf = (message: SupportCommunication): string[] =>
  message.direction === SupportCommunicationDirectionEnum.INBOUND ?
    [message.sender ?? '']
  : [message.target ?? '', ...(message.recipients ?? [])];

const toThread = (messages: SupportCommunication[]): MessageThread | undefined => {
  const sorted = [...messages].sort(bySent);
  const [first] = sorted;
  const latest = sorted.at(-1);
  if (!first?.communicationType || !latest) return undefined;
  return {
    id: first.communicationID ?? '',
    type: first.communicationType,
    subject: first.subject,
    messages: sorted,
    latest,
    unread: sorted.filter(isUnread).length,
    attachments: sorted.reduce((count, message) => count + (message.communicationAttachments?.length ?? 0), 0),
    counterparts: [...new Set(sorted.flatMap(counterpartsOf).filter(Boolean))],
  };
};

/**
 * The errand's messages in threads, the latest activity first: emails by the message ids they name, each SMS on its
 * own and all web messages in one, as an errand has one e-service to write to.
 */
export const toThreads = (messages: SupportCommunication[]): MessageThread[] => {
  const ofType = (type: MessageType) => messages.filter(({ communicationType }) => communicationType === type);
  const webMessages = ofType(MessageType.WEB_MESSAGE);
  return [
    ...groupEmails(ofType(MessageType.EMAIL)),
    ...ofType(MessageType.SMS).map((sms) => [sms]),
    ...(webMessages.length > 0 ? [webMessages] : []),
  ]
    .map(toThread)
    .filter((thread) => thread !== undefined)
    .sort((first, second) => bySent(second.latest, first.latest));
};

/** A phone number without spaces, dashes or country and trunk prefix, so that +46 70… and 070… match. */
const phoneKey = (value: string): string => value.replace(/\D/g, '').replace(/^(46|0)/, '');

const sameAddress = (first: string, second: string): boolean =>
  first.includes('@') ? first.toLowerCase() === second.toLowerCase() : phoneKey(first) === phoneKey(second);

/** The stakeholder with the address among their contact channels, when there is one. */
const stakeholderOf = (
  stakeholders: EnrichedSupportStakeholder[],
  address: string
): EnrichedSupportStakeholder | undefined =>
  stakeholders.find(({ contactChannels }) =>
    contactChannels?.some(({ value }) => !!value && sameAddress(value, address))
  );

/** The name of the stakeholder with the address, or else the address itself. */
export const partyName = (stakeholders: EnrichedSupportStakeholder[], address: string): string => {
  const stakeholder = stakeholderOf(stakeholders, address);
  const name = stakeholder ? stakeholderName(stakeholder) : '';
  return name === '' ? address : name;
};

/** Who wrote a received message, by first name when known, to put before its preview; none for a sent one. */
export const senderShortName = (
  stakeholders: EnrichedSupportStakeholder[],
  message: SupportCommunication
): string | undefined => {
  if (message.direction !== SupportCommunicationDirectionEnum.INBOUND || !message.sender) return undefined;
  return stakeholderOf(stakeholders, message.sender)?.firstName ?? partyName(stakeholders, message.sender);
};
