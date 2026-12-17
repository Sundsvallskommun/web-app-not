import { SupportCommunication, SupportCommunicationDirectionEnum } from '@data-contracts/backend/data-contracts';

import { formatDateTime } from '../../shared/format-date-time';
import { htmlToText, messageText } from './message-helpers';

export interface SplitMessage {
  /** What the message itself says. */
  text: string;
  /** The earlier messages its writer's mail program quoted below it, when found. */
  quote?: string;
}

const QUOTE_HEADER = '-----Ursprungligt meddelande-----';

/** Where mail programs put the quote: Outlook, new Outlook, Gmail, Thunderbird, Apple Mail and Yahoo. */
const QUOTE_ELEMENTS =
  '#divRplyFwdMsg, #appendonsend, .gmail_quote, .moz-cite-prefix, blockquote[type="cite"], .yahoo_quoted';

/** Classic Outlook marks it only by a line above its "Från:" block. */
const isOutlookHeader = (element: Element): boolean =>
  /border-top/i.test(element.getAttribute('style') ?? '') && /^\s*(Från|From):/.test(element.textContent ?? '');

/** The quote's first line in plain text: a header line, a "Från: … Skickat:" block, a "… skrev:" line or a "> " line. */
const TEXT_QUOTE_STARTS = [
  /^-{3,}\s*(Ursprungligt meddelande|Originalmeddelande|Original Message)\s*-{3,}/im,
  /^(Från|From):[^\n]*\n(?:[^\n]*\n)?\s*(Skickat|Sent|Datum|Date):/im,
  /^(Den|On) [^\n]*\b(skrev|wrote)\b[^\n]*:\s*$/im,
  /^>/m,
];

const splitHtml = (html: string): SplitMessage | undefined => {
  const document = new DOMParser().parseFromString(html, 'text/html');
  const start = [...document.body.querySelectorAll('*')].find(
    (element) => element.matches(QUOTE_ELEMENTS) || isOutlookHeader(element)
  );
  if (!start) return undefined;
  const range = document.createRange();
  range.selectNodeContents(document.body);
  range.setEndBefore(start);
  const before = document.createElement('div');
  before.append(range.cloneContents());
  range.selectNodeContents(document.body);
  range.setStartBefore(start);
  const after = document.createElement('div');
  after.append(range.cloneContents());
  return { text: htmlToText(before.innerHTML), quote: htmlToText(after.innerHTML) };
};

const splitText = (text: string): SplitMessage | undefined => {
  const starts = TEXT_QUOTE_STARTS.map((pattern) => pattern.exec(text)?.index).filter((index) => index !== undefined);
  if (starts.length === 0) return undefined;
  const start = Math.min(...starts);
  return { text: text.slice(0, start).trim(), quote: text.slice(start).trim() };
};

/**
 * An email split into what it says and what it quotes, so that the quote can be folded away. Found by the marks mail
 * programs leave, so a guess: when nothing is found, or nothing comes before the quote, the whole email is the text.
 */
export const splitQuote = (message: SupportCommunication): SplitMessage => {
  const whole = messageText(message);
  const split = (message.htmlMessageBody ? splitHtml(message.htmlMessageBody) : undefined) ?? splitText(whole);
  return split?.text && split.quote ? split : { text: whole };
};

/**
 * An email sent from NOT split at the quote NOT put below it, and nowhere else: what the handler wrote may well look like a
 * quote, such as an email pasted in.
 */
export const splitOwnQuote = (message: SupportCommunication): SplitMessage => {
  const whole = messageText(message);
  const start = whole.indexOf(QUOTE_HEADER);
  const text = start > 0 ? whole.slice(0, start).trim() : '';
  return text ? { text, quote: whole.slice(start).trim() } : { text: whole };
};

/**
 * The part of an earlier email to put in a reply's quote, without the quote it carries itself:
 * - sent from NOT: cut at the quote NOT added;
 * - received: cut where the sender's mail program marked its quote in the HTML. Plain text is not guessed at, so that a
 *   wrong guess never drops the customer's words; at worst, an earlier email appears twice.
 */
const textToQuote = (message: SupportCommunication): string => {
  if (message.direction === SupportCommunicationDirectionEnum.OUTBOUND) return splitOwnQuote(message).text;
  const split = message.htmlMessageBody ? splitHtml(message.htmlMessageBody) : undefined;
  return split?.text && split.quote ? split.text : messageText(message);
};

const quoted = (message: SupportCommunication): string => {
  const recipients = [...new Set([message.target, ...(message.recipients ?? [])])].filter(Boolean);
  return [
    QUOTE_HEADER,
    `Från: ${message.sender ?? ''}`,
    `Skickat: ${message.sent ? formatDateTime(message.sent) : ''}`,
    `Till: ${recipients.join(', ')}`,
    `Ämne: ${message.subject ?? ''}`,
    '',
    textToQuote(message),
  ].join('\n');
};

/**
 * A reply with the thread's earlier emails below it, the latest first, so that the recipient has the whole conversation.
 * Each is quoted without the quote it carries itself, where that can be told apart.
 */
export const withThreadQuote = (body: string, thread: SupportCommunication[]): string => {
  if (thread.length === 0) return body;
  const sentAt = ({ sent }: SupportCommunication) => (sent ? Date.parse(sent) : 0);
  const latestFirst = [...thread].sort((first, second) => sentAt(second) - sentAt(first));
  return [body.trim(), ...latestFirst.map(quoted)].join('\n\n\n');
};
