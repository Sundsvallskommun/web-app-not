import {
  EnrichedSupportStakeholder,
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum as Direction,
  SupportConversationTypeEnum,
} from '@data-contracts/backend/data-contracts';
import { describe, expect, it } from 'vitest';

import { messageText, recipientProblem, replySubject, subjectMaxLength } from './message-helpers';
import { MessageThread, partyName, toThreads } from './message-threads';

const email = (
  id: string,
  sent: string,
  headers: Record<string, string[]>,
  extra: Partial<SupportCommunication> = {}
) =>
  ({
    communicationID: id,
    communicationType: MessageType.EMAIL,
    direction: Direction.OUTBOUND,
    sent,
    emailHeaders: headers,
    ...extra,
  }) satisfies SupportCommunication;

const ids = (messages: SupportCommunication[]) => messages.map(({ communicationID }) => communicationID);

describe('toThreads', () => {
  it('puts replies in the thread of the email they answer, oldest first', () => {
    const threads = toThreads([
      email('reply', '2026-01-02', { MESSAGE_ID: ['<b>'], IN_REPLY_TO: ['<a>'], REFERENCES: ['<a>'] }),
      email('first', '2026-01-01', { MESSAGE_ID: ['<a>'] }, { subject: 'Bygglov' }),
      email('other', '2026-01-03', { MESSAGE_ID: ['<c>'] }),
    ]);

    expect(threads.map(({ id }) => id)).toEqual(['other', 'first']);
    expect(ids(threads[1]?.messages ?? [])).toEqual(['first', 'reply']);
    expect(threads[1]?.subject).toBe('Bygglov');
  });

  it('joins two threads when a later email names both', () => {
    const threads = toThreads([
      email('one', '2026-01-01', { MESSAGE_ID: ['<a>'] }),
      email('two', '2026-01-02', { MESSAGE_ID: ['<b>'] }),
      email('three', '2026-01-03', { MESSAGE_ID: ['<c>'], IN_REPLY_TO: ['<b>'], REFERENCES: ['<a>', '<b>'] }),
    ]);

    expect(threads).toHaveLength(1);
    expect(ids(threads[0]?.messages ?? [])).toEqual(['one', 'two', 'three']);
  });

  it('keeps each SMS and each email without headers on its own, and all web messages in one', () => {
    const threads = toThreads([
      { communicationID: 'sms1', communicationType: MessageType.SMS, sent: '2026-01-01' },
      { communicationID: 'sms2', communicationType: MessageType.SMS, sent: '2026-01-02' },
      { communicationID: 'web1', communicationType: MessageType.WEB_MESSAGE, sent: '2026-01-03' },
      { communicationID: 'web2', communicationType: MessageType.WEB_MESSAGE, sent: '2026-01-04' },
      email('bare1', '2026-01-05', {}),
      email('bare2', '2026-01-06', {}),
    ]);

    expect(threads.map(({ id }) => id)).toEqual(['bare2', 'bare1', 'web1', 'sms2', 'sms1']);
    expect(threads.find(({ id }) => id === 'web1')?.messages).toHaveLength(2);
  });

  it('counts unread received messages and attachments, and lists the other side', () => {
    const [thread] = toThreads([
      email(
        'first',
        '2026-01-01',
        { MESSAGE_ID: ['<a>'] },
        { target: 'kund@example.com', recipients: ['kund@example.com'] }
      ),
      email(
        'answer',
        '2026-01-02',
        { MESSAGE_ID: ['<b>'], IN_REPLY_TO: ['<a>'] },
        {
          direction: Direction.INBOUND,
          sender: 'kund@example.com',
          viewed: false,
          communicationAttachments: [{ id: 'file', fileName: 'ritning.pdf' }],
        }
      ),
    ]);

    expect(thread?.unread).toBe(1);
    expect(thread?.attachments).toBe(1);
    expect(thread?.counterparts).toEqual(['kund@example.com']);
    expect(thread?.latest.communicationID).toBe('answer');
  });

  it('sends what a handler wrote to a related errand to its number once known, not counted as a party', () => {
    const conversation = (relatedErrand?: { errandNumber: string }) => ({
      id: 'internal',
      type: SupportConversationTypeEnum.INTERNAL,
      topic: 'KC-2020-000002 - KC-2020-000001',
      relationIds: ['relation'],
      ...(relatedErrand && { relatedErrand }),
      messages: [
        { communicationID: 'theirs', direction: Direction.INBOUND, sender: 'other-handler', sent: '2026-01-01' },
        { communicationID: 'mine', direction: Direction.OUTBOUND, sent: '2026-01-02' },
      ],
      writers: {},
      handlers: {},
    });
    const sentTo = (thread?: MessageThread) =>
      thread?.messages.find(({ communicationID }) => communicationID === 'mine')?.recipients;

    const [known] = toThreads([], [conversation({ errandNumber: 'KC-2020-000001' })]);
    expect(sentTo(known)).toEqual(['KC-2020-000001']);
    expect(known?.counterparts).toEqual(['other-handler']);

    const [unknown] = toThreads([], [conversation()]);
    expect(sentTo(unknown)).toBeUndefined();
  });
});

describe('partyName', () => {
  const stakeholders: EnrichedSupportStakeholder[] = [
    {
      stakeholderKey: 'company-key',
      organizationName: 'Företaget AB',
      contactChannels: [
        { type: 'EMAIL', value: 'Info@Example.com' },
        { type: 'PHONE', value: '070-174 06 35' },
      ],
    },
  ];

  it.each([
    ['an email address in other case', 'info@example.com'],
    ['a phone number in international format', '+46701740635'],
  ])('names the stakeholder with %s', (_case, address) => {
    expect(partyName(stakeholders, address)).toBe('Företaget AB');
  });

  it('falls back on the address', () => {
    expect(partyName(stakeholders, 'okand@example.com')).toBe('okand@example.com');
  });
});

describe('replySubject', () => {
  it('puts "Sv: " in front once, within the length the backend takes', () => {
    expect(replySubject('Bygglov')).toBe('Sv: Bygglov');
    expect(replySubject('SV: Bygglov')).toBe('SV: Bygglov');
    expect(replySubject('x'.repeat(255))).toHaveLength(255);
  });
});

describe('messageText', () => {
  it('keeps the text part when there is one', () => {
    expect(messageText({ messageBody: 'Hej', htmlMessageBody: '<p>Annat</p>' })).toBe('Hej');
  });

  it('falls back on the text of the HTML part, its lines kept and its scripts and styles left out', () => {
    expect(
      messageText({
        messageBody: ' ',
        htmlMessageBody:
          '<style>p { color: red }</style><p>Hej!</p><p>Rad ett<br>rad två</p><script>alert(1)</script><img src="x" onerror="alert(2)">',
      })
    ).toBe('Hej!\nRad ett\nrad två');
  });
});

describe('subjectMaxLength', () => {
  it('leaves room for the errand number the backend puts first', () => {
    expect(subjectMaxLength('KC-2020-000001')).toBe(255 - 'Ärende #KC-2020-000001 – '.length);
  });
});

describe('recipientProblem for an email address', () => {
  it.each(['kim@example.com', 'kim.testsson@mail.example.se'])('takes %s', (address) => {
    expect(recipientProblem('EMAIL', address, [])).toBeUndefined();
  });

  it.each([
    'kim',
    'kim@',
    '@example.com',
    'kim@example',
    'kim@.com',
    'kim@example.',
    'kim@a@example.com',
    'kim @example.com',
  ])('refuses %s', (address) => {
    expect(recipientProblem('EMAIL', address, [])).toBe('email_invalid');
  });
});
