import {
  EnrichedSupportStakeholder,
  SupportCommunication,
  SupportCommunicationAttachment,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum,
} from '@data-contracts/backend/data-contracts';
import { CircleUser, Globe, Link, LucideIcon, Mail, MessageSquare, Monitor, Phone } from 'lucide-react';

import { isContactType, isPrimary, stakeholderName } from '../../details/stakeholders/stakeholder-helpers';
import { EMAIL_ADDRESS } from '../../shared/email-address';
import { SHORT_TEXT_MAX_LENGTH } from '../../shared/text-lengths';
import { MINA_SIDOR, RELATED_ERRAND, ThreadType } from './message-threads';

export const CHANNEL_ICON: Record<ThreadType, LucideIcon> = {
  [MessageType.EMAIL]: Mail,
  [MessageType.SMS]: MessageSquare,
  [MessageType.WEB_MESSAGE]: Globe,
  [MINA_SIDOR]: Monitor,
  [RELATED_ERRAND]: Link,
};

/** As the "Nytt meddelande" menu shows the channels. */
export const NEW_MESSAGE_ICON: Record<NewMessageType, LucideIcon> = {
  EMAIL: Mail,
  MINA_SIDOR: CircleUser,
  WEB_MESSAGE: Globe,
  SMS: Phone,
  RELATED_ERRAND: Link,
};

/** The channels sent to an address or number of the handler's choosing. */
export type RecipientType = 'EMAIL' | 'SMS';

/**
 * A web message goes to the e-service the errand came from, one on Mina sidor to the case owners, one to a related
 * errand to its handlers.
 */
export type NewMessageType = RecipientType | 'WEB_MESSAGE' | typeof MINA_SIDOR | typeof RELATED_ERRAND;

export const hasRecipients = (type: NewMessageType): type is RecipientType => type === 'EMAIL' || type === 'SMS';

/** Whether files go along: they do with all but an SMS. */
export const takesFiles = (type: NewMessageType): boolean => type !== 'SMS';

export interface MessageDraft {
  type: NewMessageType;
  /** Each gets a message of their own, as in Draken; none for a channel with recipients of its own. */
  recipients: string[];
  /** Emails only. */
  subject: string;
  body: string;
  /** Emails only: the HTML part, when it is more than the body's text. */
  htmlBody?: string;
  /** Files already on the errand; all but an SMS. */
  attachmentIds?: string[];
  /** To a related errand only: the relation the conversation is held for, and its topic should it be new. */
  relation?: { id: string; topic: string };
}

export interface RecipientChoice {
  value: string;
  label: string;
}

const CONTACT_TYPE: Record<RecipientType, string> = { EMAIL: 'EMAIL', SMS: 'PHONE' };

/** The stakeholders' email addresses, or phone numbers for an SMS, to pick a recipient from. */
export const recipientChoices = (stakeholders: EnrichedSupportStakeholder[], type: RecipientType): RecipientChoice[] =>
  stakeholders.flatMap((stakeholder) =>
    (stakeholder.contactChannels ?? [])
      .filter((channel) => isContactType(channel.type, CONTACT_TYPE[type]) && channel.value)
      .map(({ value = '' }) => {
        const name = stakeholderName(stakeholder);
        return { value, label: name ? `${name} (${value})` : value };
      })
  );

/**
 * The primary stakeholder's first email address, or mobile number for an SMS, to start from, as Draken does; one that
 * can't be sent to, such as a landline, is passed over.
 */
export const defaultRecipient = (
  stakeholders: EnrichedSupportStakeholder[],
  type: RecipientType
): string | undefined => {
  const primary = stakeholders.find(isPrimary);
  if (!primary) return undefined;
  return recipientChoices([primary], type).find(({ value }) => !recipientProblem(type, value, []))?.value;
};

/** The recipient as sent: a phone number in international format, an email address trimmed. */
export const toRecipient = (type: RecipientType, value: string): string =>
  type === 'SMS' ? toInternationalPhone(value) : value.trim();

/** Why the recipient can't be added, or undefined when it can. */
export const recipientProblem = (
  type: RecipientType,
  value: string,
  added: string[]
): 'required' | 'email_invalid' | 'phone_invalid' | 'duplicate' | undefined => {
  if (!value.trim()) return 'required';
  const recipient = toRecipient(type, value);
  if (type === 'SMS' && !SMS_NUMBER.test(recipient)) return 'phone_invalid';
  if (type === 'EMAIL' && !EMAIL_ADDRESS.test(recipient)) return 'email_invalid';
  if (added.some((other) => other.toLowerCase() === recipient.toLowerCase())) return 'duplicate';
  return undefined;
};

/** 070-174 06 35 → +46701740635, as SMS are sent; a number already international is kept. */
export const toInternationalPhone = (value: string): string => {
  const compact = value.replace(/[\s-]/g, '');
  if (compact.startsWith('+')) return compact;
  if (compact.startsWith('00')) return `+${compact.slice(2)}`;
  if (compact.startsWith('0')) return `+46${compact.slice(1)}`;
  return compact;
};

// Kept in step with the backend's SupportSmsInput (backend/src/dtos/supportmanagement/support-message.input.ts).
const SMS_NUMBER = /^\+467[02369]\d{7}$/;

export const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** The text as the email's HTML part, its line breaks kept. */
export const toHtml = (text: string): string => `<p>${escapeHtml(text).replace(/\r?\n/g, '<br>')}</p>`;

/**
 * How long the handler's subject may be: the backend puts "Ärende #<number> – " first, within the same limit, so that
 * replies find the errand. Kept in step with errandSubject (backend/src/services/supportmanagement/support-message-subject.ts).
 */
export const subjectMaxLength = (errandNumber = ''): number =>
  SHORT_TEXT_MAX_LENGTH - `Ärende #${errandNumber} – `.length;

/** The subject with "Sv: " in front, cut to the length the backend takes. */
export const replySubject = (subject = ''): string =>
  (/^sv:/i.test(subject) ? subject : `Sv: ${subject}`).slice(0, SHORT_TEXT_MAX_LENGTH);

/** Who a reply to the message goes to: the one who wrote it, or whom it was sent to. */
export const replyRecipient = (message: SupportCommunication): string | undefined =>
  message.direction === SupportCommunicationDirectionEnum.INBOUND ?
    message.sender
  : (message.target ?? message.recipients?.[0]);

/** The messages' files: those sent from the errand under their errand attachment id, the others under their own. */
export const messageFilesOf = (messages: SupportCommunication[]): SupportCommunicationAttachment[] =>
  messages.flatMap(({ communicationAttachments }) => communicationAttachments ?? []);

const BLOCK_ELEMENTS = 'p, div, li, tr, h1, h2, h3, h4, h5, h6, blockquote';

/**
 * The text of an HTML body, its paragraphs and line breaks kept. Parsed into an inert document, so nothing in it runs or
 * loads; scripts and styles are dropped so that their code doesn't show as text.
 */
export const htmlToText = (html: string): string => {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll('script, style').forEach((element) => {
    element.remove();
  });
  body.querySelectorAll('br').forEach((element) => {
    element.replaceWith('\n');
  });
  body.querySelectorAll(BLOCK_ELEMENTS).forEach((element) => {
    element.append('\n');
  });
  return (body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
};

/** The message as plain text: its text part, or the text of its HTML part when it came without one. */
export const messageText = ({ messageBody, htmlMessageBody }: SupportCommunication): string =>
  messageBody?.trim() ? messageBody : htmlToText(htmlMessageBody ?? '');
