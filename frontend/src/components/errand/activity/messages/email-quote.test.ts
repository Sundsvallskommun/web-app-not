import {
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum,
  SupportCommunicationDirectionEnum,
} from '@data-contracts/backend/data-contracts';
import { describe, expect, it } from 'vitest';

import { formatDateTime } from '../../shared/format-date-time';
import { quotedEmails, splitOwnQuote, splitQuote, withThreadQuote } from './email-quote';

const email = (fields: Partial<SupportCommunication>): SupportCommunication => ({
  communicationType: SupportCommunicationCommunicationTypeEnum.EMAIL,
  direction: SupportCommunicationDirectionEnum.INBOUND,
  ...fields,
});

describe('splitQuote', () => {
  it('finds the quote of classic Outlook, below a line and a "Från:" block', () => {
    const htmlMessageBody =
      '<div class="WordSection1"><p class="MsoNormal">Tack för svaret</p><p>&nbsp;</p>' +
      '<div style="border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0cm 0cm 0cm">' +
      '<p><b>Från:</b> Handläggare &lt;handlaggare@example.com&gt;<br><b>Skickat:</b> den 17 december 2026 10:21</p></div>' +
      '<p>Vi har tagit emot ditt ärende.</p></div>';

    const { text, quote } = splitQuote(email({ htmlMessageBody, messageBody: 'Tack för svaret\nFrån: …' }));

    expect(text).toBe('Tack för svaret');
    expect(quote).toMatch(/^Från: Handläggare <handlaggare@example.com>/);
    expect(quote).toContain('Vi har tagit emot ditt ärende.');
  });

  it.each([
    ['new Outlook', '<div id="divRplyFwdMsg"><b>From:</b> x</div><div>Earlier</div>'],
    ['Gmail', '<div class="gmail_quote">Den 17 dec. 2026 skrev X:<blockquote>Earlier</blockquote></div>'],
    ['Apple Mail', '<blockquote type="cite">Earlier</blockquote>'],
  ])('finds the quote of %s', (_client, quoteHtml) => {
    const { text, quote } = splitQuote(email({ htmlMessageBody: `<div>Thanks</div>${quoteHtml}` }));

    expect(text).toBe('Thanks');
    expect(quote).toContain('Earlier');
  });

  it.each([
    ['our own header', 'Hej\n\n-----Ursprungligt meddelande-----\nFrån: kund@example.com'],
    ['a "Från: … Skickat:" block', 'Hej\nFrån: Kund <kund@example.com>\r\nSkickat: den 17 december 2026'],
    ['a "skrev:" line', 'Hej\n\nDen tors 17 dec. 2026 kl 10:21 skrev Kund <kund@example.com>:\n> Earlier'],
    ['"> " lines', 'Hej\n> Earlier'],
  ])('finds a quote in plain text by %s', (_mark, messageBody) => {
    const { text, quote } = splitQuote(email({ messageBody }));

    expect(text).toBe('Hej');
    expect(quote).toBeDefined();
  });

  it('keeps the whole email as its text when no quote is found', () => {
    expect(splitQuote(email({ messageBody: 'Hej\nFrån och med måndag är vi stängda.' }))).toEqual({
      text: 'Hej\nFrån och med måndag är vi stängda.',
    });
  });

  it('keeps the whole email as its text when nothing comes before the quote', () => {
    const messageBody = '-----Ursprungligt meddelande-----\nFrån: kund@example.com\n\nHej';

    expect(splitQuote(email({ messageBody }))).toEqual({ text: messageBody });
  });
});

describe('splitOwnQuote', () => {
  it('splits a sent email at the quote NOT put below it', () => {
    expect(
      splitOwnQuote(
        email({ messageBody: 'Två veckor.\n\n\n-----Ursprungligt meddelande-----\nFrån: kund@example.com' })
      )
    ).toEqual({ text: 'Två veckor.', quote: '-----Ursprungligt meddelande-----\nFrån: kund@example.com' });
  });

  it('leaves what the handler wrote whole, even where it looks like a quote', () => {
    const messageBody = 'Se nedan.\nFrån: Kund <kund@example.com>\nSkickat: igår\n> Hej';

    expect(splitOwnQuote(email({ messageBody }))).toEqual({ text: messageBody });
  });
});

describe('withThreadQuote', () => {
  const question = email({
    sender: 'kund@example.com',
    target: 'arende@example.com',
    sent: '2026-12-16T09:00:00+01:00',
    subject: 'Fråga',
    messageBody: 'Hur gör jag?',
  });
  const answer = email({
    direction: SupportCommunicationDirectionEnum.OUTBOUND,
    sender: 'arende@example.com',
    target: 'kund@example.com',
    sent: '2026-12-16T10:00:00+01:00',
    subject: 'Ärende #KC-2020-000001 – Sv: Fråga',
    messageBody: 'Så här.\n\n-----Ursprungligt meddelande-----\nFrån: kund@example.com\n\nHur gör jag?',
  });

  it('quotes each earlier email once, the latest first, under a header of its own', () => {
    const { text } = withThreadQuote('Något mer?', [question, answer]);

    expect(text).toBe(
      [
        'Något mer?',
        [
          '-----Ursprungligt meddelande-----',
          'Från: arende@example.com',
          `Skickat: ${formatDateTime('2026-12-16T10:00:00+01:00')}`,
          'Till: kund@example.com',
          'Ämne: Ärende #KC-2020-000001 – Sv: Fråga',
          '',
          'Så här.',
        ].join('\n'),
        [
          '-----Ursprungligt meddelande-----',
          'Från: kund@example.com',
          `Skickat: ${formatDateTime('2026-12-16T09:00:00+01:00')}`,
          'Till: arende@example.com',
          'Ämne: Fråga',
          '',
          'Hur gör jag?',
        ].join('\n'),
      ].join('\n\n\n')
    );
  });

  it('quotes a received email up to the quote its mail program marked, and a plain one whole', () => {
    const marked = email({
      sent: '2026-12-16T11:00:00+01:00',
      htmlMessageBody:
        '<div>Tack!</div><div class="gmail_quote">Den 16 dec. 2026 skrev X:<blockquote>Så här.</blockquote></div>',
    });
    const plain = email({
      sent: '2026-12-16T09:00:00+01:00',
      messageBody: 'Här är tiderna:\nFrån: måndag 8.00\nDatum: 12 januari',
    });

    const { text } = withThreadQuote('Bra.', [plain, marked]);

    expect(text).toContain('\n\nTack!');
    expect(text).not.toContain('Så här.');
    expect(text).toContain('Här är tiderna:\nFrån: måndag 8.00\nDatum: 12 januari');
  });

  it('sets each earlier email off in the HTML part, under a line and a header with its labels in bold', () => {
    const { html } = withThreadQuote('Något <mer>?', [question]);

    expect(html).toBe(
      '<p>Något &lt;mer&gt;?</p>' +
        '<div style="border-top:1px solid #b5b5b5;margin-top:24px;padding-top:12px">' +
        `<p><b>Från:</b> kund@example.com<br><b>Skickat:</b> ${formatDateTime('2026-12-16T09:00:00+01:00')}` +
        '<br><b>Till:</b> arende@example.com<br><b>Ämne:</b> Fråga</p>' +
        '<p>Hur gör jag?</p></div>'
    );
  });

  it('leaves a reply with no earlier emails as written', () => {
    expect(withThreadQuote('Hej', [])).toEqual({ text: 'Hej', html: '<p>Hej</p>' });
  });
});

describe('quotedEmails', () => {
  it('splits a quote into its emails, each with its header apart', () => {
    const quote = [
      '-----Ursprungligt meddelande-----',
      'Från: arende@example.com',
      'Skickat: 16 dec. 2026 10:00',
      'Ämne: Sv: Fråga',
      '',
      'Så här.',
      '',
      'Den 16 dec. 2026 skrev kund@example.com:',
      'Hur gör jag?',
    ].join('\n');

    expect(quotedEmails(quote)).toMatchObject([
      {
        header: [
          { label: 'Från', value: 'arende@example.com' },
          { label: 'Skickat', value: '16 dec. 2026 10:00' },
          { label: 'Ämne', value: 'Sv: Fråga' },
        ],
        text: 'Så här.',
      },
      { header: [{ value: 'Den 16 dec. 2026 skrev kund@example.com:' }], text: 'Hur gör jag?' },
    ]);
  });

  it('tells the emails and their header lines apart by where they are in the quote', () => {
    const quote = 'Från: a@example.com\nÄmne: A\n\nEtt\n\nDen 1 jan. skrev b@example.com:\nTvå';

    const [first, second] = quotedEmails(quote);

    expect([first?.id, second?.id]).toEqual([0, quote.indexOf('Den 1 jan.')]);
    expect(first?.header.map(({ id }) => id)).toEqual([0, 1]);
  });

  it('reads a header with blank lines between its lines, as Outlook writes it, up to its subject', () => {
    expect(
      quotedEmails('Från: kund@example.com\n\nSkickat: 16 dec. 2026\n\nÄmne: Fråga\n\n\nTill: alla\nHej')
    ).toMatchObject([
      {
        header: [
          { label: 'Från', value: 'kund@example.com' },
          { label: 'Skickat', value: '16 dec. 2026' },
          { label: 'Ämne', value: 'Fråga' },
        ],
        text: 'Till: alla\nHej',
      },
    ]);
  });

  it('keeps a quote it cannot split as one email without a header', () => {
    expect(quotedEmails('> Hur gör jag?')).toMatchObject([{ header: [], text: '> Hur gör jag?' }]);
  });
});
