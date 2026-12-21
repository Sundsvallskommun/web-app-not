import {
  EnrichedSupportStakeholder,
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum,
  SupportConversationTypeEnum,
} from '@data-contracts/backend/data-contracts';
import { ErrandConversation } from '@stores/index';

import { stakeholderName } from '../../details/stakeholders/stakeholder-helpers';

/** A conversation on Mina sidor, which the errand's other messages are listed with. */
export const MINA_SIDOR = 'MINA_SIDOR';

/** A conversation with the handlers of a related errand, such as an uppdrag. */
export const RELATED_ERRAND = 'RELATED_ERRAND';

export type ThreadType = MessageType | typeof MINA_SIDOR | typeof RELATED_ERRAND;

/** In the order the channels are offered. */
export const THREAD_TYPES: readonly ThreadType[] = [
  MessageType.EMAIL,
  MessageType.SMS,
  MessageType.WEB_MESSAGE,
  MINA_SIDOR,
  RELATED_ERRAND,
];

export interface MessageThread {
  /** The first message's id. */
  id: string;
  type: ThreadType;
  /** The conversation the thread is, on Mina sidor or with a related errand. */
  conversationId?: string;
  /** The first message's subject, which only emails have; for a related errand, the errand. */
  subject?: string;
  /** Oldest first. */
  messages: SupportCommunication[];
  latest: SupportCommunication;
  unread: number;
  attachments: number;
  /** The email addresses, phone numbers and party ids of the other side, as written in the messages. */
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

const toThread = (messages: SupportCommunication[], type?: ThreadType): MessageThread | undefined => {
  const sorted = [...messages].sort(bySent);
  const [first] = sorted;
  const latest = sorted.at(-1);
  const threadType = type ?? first?.communicationType;
  if (!first || !latest || !threadType) return undefined;
  return {
    id: first.communicationID ?? '',
    type: threadType,
    subject: first.subject,
    messages: sorted,
    latest,
    unread: sorted.filter(isUnread).length,
    attachments: sorted.reduce((count, message) => count + (message.communicationAttachments?.length ?? 0), 0),
    counterparts: [...new Set(sorted.flatMap(counterpartsOf).filter(Boolean))],
  };
};

/**
 * A conversation on Mina sidor as a thread; what a handler wrote there went to the case owners. Its parties are the
 * owners and the people who wrote, not the other handlers.
 */
const minaSidorThread = (
  { id, messages, writers }: ErrandConversation,
  ownerIds: string[]
): MessageThread | undefined => {
  const thread = toThread(
    messages.map((message) =>
      message.direction === SupportCommunicationDirectionEnum.OUTBOUND ? { ...message, recipients: ownerIds } : message
    ),
    MINA_SIDOR
  );
  const isParty = (address: string) => ownerIds.includes(address) || address in writers;
  return thread && { ...thread, conversationId: id, counterparts: thread.counterparts.filter(isParty) };
};

/** "AOT-26120045 – Nytt ärende"; the conversation's topic when the errand isn't known. */
const relatedErrandLabel = ({ relatedErrand, topic }: ErrandConversation): string | undefined => {
  if (!relatedErrand) return topic;
  return relatedErrand.title ? `${relatedErrand.errandNumber} – ${relatedErrand.title}` : relatedErrand.errandNumber;
};

/**
 * A conversation with the handlers of a related errand as a thread; what a handler wrote there went to that errand, by
 * its number once known. Its parties are those who wrote from there.
 */
const relatedErrandThread = (conversation: ErrandConversation): MessageThread | undefined => {
  const errandNumber = conversation.relatedErrand?.errandNumber;
  const thread = toThread(
    conversation.messages.map((message) =>
      message.direction === SupportCommunicationDirectionEnum.OUTBOUND && errandNumber ?
        { ...message, recipients: [errandNumber] }
      : message
    ),
    RELATED_ERRAND
  );
  return (
    thread && {
      ...thread,
      conversationId: conversation.id,
      subject: relatedErrandLabel(conversation),
      counterparts: thread.counterparts.filter((address) => address !== errandNumber),
    }
  );
};

const toConversationThread = (conversation: ErrandConversation, ownerIds: string[]): MessageThread | undefined =>
  conversation.type === SupportConversationTypeEnum.INTERNAL ?
    relatedErrandThread(conversation)
  : minaSidorThread(conversation, ownerIds);

/**
 * The errand's messages in threads, the latest activity first: emails by the message ids they name, each SMS on its
 * own, all web messages in one, as an errand has one e-service to write to, and each conversation, on Mina sidor or
 * with a related errand. `ownerIds`: the case owners' party ids, whom a handler writes to on Mina sidor.
 */
export const toThreads = (
  messages: SupportCommunication[],
  conversations: ErrandConversation[] = [],
  ownerIds: string[] = []
): MessageThread[] => {
  const ofType = (type: MessageType) => messages.filter(({ communicationType }) => communicationType === type);
  const webMessages = ofType(MessageType.WEB_MESSAGE);
  return [
    ...[
      ...groupEmails(ofType(MessageType.EMAIL)),
      ...ofType(MessageType.SMS).map((sms) => [sms]),
      ...(webMessages.length > 0 ? [webMessages] : []),
    ].map((thread) => toThread(thread)),
    ...conversations.map((conversation) => toConversationThread(conversation, ownerIds)),
  ]
    .filter((thread) => thread !== undefined)
    .sort((first, second) => bySent(second.latest, first.latest));
};

/** A phone number without spaces, dashes or country and trunk prefix, so that +46 70… and 070… match. */
const phoneKey = (value: string): string => value.replace(/\D/g, '').replace(/^(46|0)/, '');

const sameAddress = (first: string, second: string): boolean =>
  first.includes('@') ? first.toLowerCase() === second.toLowerCase() : phoneKey(first) === phoneKey(second);

/** The stakeholder with the address among their contact channels, or with it as party id, when there is one. */
const stakeholderOf = (
  stakeholders: EnrichedSupportStakeholder[],
  address: string
): EnrichedSupportStakeholder | undefined =>
  stakeholders.find(
    ({ externalId, contactChannels }) =>
      externalId === address || contactChannels?.some(({ value }) => !!value && sameAddress(value, address))
  );

/** The name of the stakeholder with the address or party id, or else the address itself. */
export const partyName = (stakeholders: EnrichedSupportStakeholder[], address: string): string => {
  const stakeholder = stakeholderOf(stakeholders, address);
  const name = stakeholder ? stakeholderName(stakeholder) : '';
  return name === '' ? address : name;
};

/**
 * Who wrote a received message, by first name when a stakeholder, else as `nameOf` names them, to put before its
 * preview; none for a sent one.
 */
export const senderShortName = (
  stakeholders: EnrichedSupportStakeholder[],
  message: SupportCommunication,
  nameOf: (address: string) => string
): string | undefined => {
  if (message.direction !== SupportCommunicationDirectionEnum.INBOUND || !message.sender) return undefined;
  return stakeholderOf(stakeholders, message.sender)?.firstName ?? nameOf(message.sender);
};
