import { SupportCommunication, SupportCommunicationDirectionEnum } from '@data-contracts/backend/data-contracts';

import { formatDateTime } from '../../shared/format-date-time';
import { escapeHtml, htmlToText, messageText, toHtml } from './message-helpers';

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

/** Where a quoted email starts in plain text: a header line, a "Från: … Skickat:" block or a "… skrev:" line. */
const QUOTED_EMAIL_STARTS = [
  /^-{3,}\s*(Ursprungligt meddelande|Originalmeddelande|Original Message)\s*-{3,}/gim,
  /^(Från|From):[^\n]*\n(?:[^\n]*\n)?\s*(Skickat|Sent|Datum|Date):/gim,
  /^(Den|On) [^\n]*\b(skrev|wrote)\b[^\n]*:\s*$/gim,
];
/** The quote's first line in plain text: where a quoted email starts, or a "> " line. */
const TEXT_QUOTE_STARTS = [...QUOTED_EMAIL_STARTS, /^>/m];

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
  const starts = TEXT_QUOTE_STARTS.map((pattern) => text.search(pattern)).filter((index) => index >= 0);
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

const headerOf = (message: SupportCommunication): { label: string; value: string }[] => {
  const recipients = [...new Set([message.target, ...(message.recipients ?? [])])].filter(Boolean);
  return [
    { label: 'Från', value: message.sender ?? '' },
    { label: 'Skickat', value: message.sent ? formatDateTime(message.sent) : '' },
    { label: 'Till', value: recipients.join(', ') },
    { label: 'Ämne', value: message.subject ?? '' },
  ];
};

const quotedText = (message: SupportCommunication): string =>
  [QUOTE_HEADER, ...headerOf(message).map(({ label, value }) => `${label}: ${value}`), '', textToQuote(message)].join(
    '\n'
  );

// A line above, as mail programs set off a quote, in place of the header line.
const quotedHtml = (message: SupportCommunication): string => {
  const header = headerOf(message)
    .map(({ label, value }) => `<b>${label}:</b> ${escapeHtml(value)}`)
    .join('<br>');
  return `<div style="border-top:1px solid #b5b5b5;margin-top:24px;padding-top:12px"><p>${header}</p>${toHtml(textToQuote(message))}</div>`;
};

/**
 * A reply with the thread's earlier emails below it, the latest first, so that the recipient has the whole conversation.
 * Each is quoted without the quote it carries itself, where that can be told apart. As text and as the email's HTML part.
 */
export const withThreadQuote = (body: string, thread: SupportCommunication[]): { text: string; html: string } => {
  const sentAt = ({ sent }: SupportCommunication) => (sent ? Date.parse(sent) : 0);
  const latestFirst = [...thread].sort((first, second) => sentAt(second) - sentAt(first));
  return {
    text: [body.trim(), ...latestFirst.map(quotedText)].join('\n\n\n'),
    html: [toHtml(body.trim()), ...latestFirst.map(quotedHtml)].join(''),
  };
};

interface QuoteHeaderLine {
  /** Its line in the email, which tells it apart. */
  id: number;
  /** Left out for a line such as "Den 12 jan. 2026 skrev Kund:". */
  label?: string;
  value: string;
}

export interface QuotedEmail {
  /** Where it starts in the quote, which tells it apart. */
  id: number;
  header: QuoteHeaderLine[];
  text: string;
}

/** A line such as "-----Ursprungligt meddelande-----". */
const isHeaderLine = (text: string): boolean =>
  text.length >= 6 && !text.includes('\n') && text.startsWith('---') && text.endsWith('---');
const LABELED_LINE = /^(Från|From|Skickat|Sent|Datum|Date|Till|To|Kopia|Cc|Ämne|Subject):(.*)$/i;
const WROTE_LINE = /^(Den|On) .*\b(skrev|wrote)\b.*:$/i;
const SUBJECT_LABEL = /^(Ämne|Subject)$/i;

const toQuotedEmail = (part: string, id: number): QuotedEmail => {
  const lines = part.split('\n');
  const header: QuoteHeaderLine[] = [];
  let end = 0;
  // The subject or a "… skrev:" line is a header's last, so that the email's own first line is never taken for a header
  // line. Blank lines are skipped: Outlook's plain text has them between the header lines.
  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    const labeled = LABELED_LINE.exec(line);
    const wrote = !labeled && WROTE_LINE.test(line);
    if (!labeled && !wrote && line && !isHeaderLine(line)) break;
    if (labeled) header.push({ id: index, label: labeled[1], value: (labeled[2] ?? '').trim() });
    if (wrote) header.push({ id: index, value: line });
    end = index + 1;
    if (wrote || SUBJECT_LABEL.test(labeled?.[1] ?? '')) break;
  }
  return { id, header, text: lines.slice(end).join('\n').trim() };
};

/**
 * A quote split into the emails in it, each with its header apart, so that they can be told apart. Found by the same
 * marks as the quote, so a guess: what can't be split stays one email without a header.
 */
export const quotedEmails = (quote: string): QuotedEmail[] => {
  const found = QUOTED_EMAIL_STARTS.flatMap((pattern) => [...quote.matchAll(pattern)].map(({ index }) => index));
  const sorted = [...new Set([0, ...found])].sort((first, second) => first - second);
  // A header line is followed by its "Från: … Skickat:" block, which belongs to the same email.
  const starts = sorted.filter(
    (start, position) => position === 0 || !isHeaderLine(quote.slice(sorted[position - 1], start).trim())
  );
  return starts
    .map((start, position) => ({ start, part: quote.slice(start, starts[position + 1]).trim() }))
    .filter(({ part }) => part)
    .map(({ start, part }) => toQuotedEmail(part, start));
};
