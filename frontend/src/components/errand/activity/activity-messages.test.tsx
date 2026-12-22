import {
  EnrichedSupportErrand,
  ErrandRelationDirectionEnum,
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum as Direction,
  SupportConversationIdentifierTypeEnum as IdentifierType,
  SupportConversationMessage,
  SupportConversationMessageTypeEnum,
  SupportConversationTypeEnum,
} from '@data-contracts/backend/data-contracts';
import { getSupportAttachments, uploadSupportAttachment } from '@services/supportmanagement/support-attachment-service';
import {
  findOrCreateExternalConversation,
  findOrCreateRelatedConversation,
  getSupportConversationMessages,
  getSupportConversations,
  markSupportConversationMessagesRead,
  sendSupportConversationMessage,
} from '@services/supportmanagement/support-conversation-service';
import { getHandoverTargets } from '@services/supportmanagement/support-handover-service';
import {
  getSupportMessages,
  sendSupportEmail,
  sendSupportSms,
  sendSupportWebMessage,
  setSupportMessageViewed,
} from '@services/supportmanagement/support-message-service';
import { getSupportNotes } from '@services/supportmanagement/support-note-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useUserStore } from '@stores/index';
import {
  act,
  BoundFunctions,
  cleanup,
  fireEvent,
  queries,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandActivity from './errand-activity.component';

vi.mock('@services/supportmanagement/support-message-service', () => ({
  getSupportMessages: vi.fn(),
  setSupportMessageViewed: vi.fn(),
  getSupportMessageAttachmentFile: vi.fn(),
  sendSupportEmail: vi.fn(),
  sendSupportSms: vi.fn(),
  sendSupportWebMessage: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-conversation-service', () => ({
  getSupportConversations: vi.fn(),
  getSupportConversationMessages: vi.fn(),
  findOrCreateExternalConversation: vi.fn(),
  findOrCreateRelatedConversation: vi.fn(),
  sendSupportConversationMessage: vi.fn(),
  markSupportConversationMessagesRead: vi.fn(),
  getSupportConversationAttachmentFile: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-note-service', () => ({ getSupportNotes: vi.fn() }));
vi.mock('@services/supportmanagement/support-relation-service', () => ({ getErrandRelations: vi.fn() }));
vi.mock('@services/supportmanagement/support-handover-service', () => ({ getHandoverTargets: vi.fn() }));
vi.mock('@services/supportmanagement/support-attachment-service', () => ({
  getSupportAttachments: vi.fn(),
  uploadSupportAttachment: vi.fn(),
}));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const ERRAND_ID = 'errand-id';
const CUSTOMER_EMAIL = 'kund@example.com';
const CONTACT_EMAIL = 'kontakt@example.com';
const TYPED_EMAIL = 'annan@example.com';

const question: SupportCommunication = {
  communicationID: 'question',
  communicationType: MessageType.EMAIL,
  direction: Direction.INBOUND,
  sender: CUSTOMER_EMAIL,
  subject: 'Fråga om bygglov',
  messageBody: 'Hur lång tid tar det?',
  sent: '2026-12-01T10:00:00+01:00',
  viewed: false,
  emailHeaders: { MESSAGE_ID: ['<question@not>'] },
  communicationAttachments: [{ id: 'file', fileName: 'ritning.pdf' }],
};
const sms: SupportCommunication = {
  communicationID: 'sms',
  communicationType: MessageType.SMS,
  direction: Direction.OUTBOUND,
  target: '+46701740605',
  messageBody: 'Vi ringer i morgon',
  sent: '2026-11-30T10:00:00+01:00',
  viewed: true,
};
const errand: EnrichedSupportErrand = {
  id: ERRAND_ID,
  version: 1,
  status: 'ONGOING',
  stakeholders: [
    {
      stakeholderKey: 'customer-key',
      role: 'PRIMARY',
      organizationName: 'Företaget AB',
      contactChannels: [
        { type: 'Email', value: CUSTOMER_EMAIL },
        { type: 'Phone', value: '070-174 06 05' },
      ],
    },
    {
      stakeholderKey: 'contact-key',
      role: 'CONTACT',
      firstName: 'Per',
      lastName: 'Hallqvist',
      contactChannels: [{ type: 'EMAIL', value: CONTACT_EMAIL }],
    },
  ],
};

const CONVERSATION_ID = 'conversation-id';
const OWNER_PARTY_ID = 'owner-party-id';

/** The case owner, whom Mina sidor reaches by party id. */
const withOwnerOnMinaSidor = (shown: EnrichedSupportErrand): EnrichedSupportErrand => ({
  ...shown,
  stakeholders: (shown.stakeholders ?? []).map((stakeholder) =>
    stakeholder.role === 'PRIMARY' ? { ...stakeholder, externalId: OWNER_PARTY_ID } : stakeholder
  ),
});

const fromEService: EnrichedSupportErrand = {
  ...errand,
  channel: 'ESERVICE',
  externalTags: [{ key: 'caseId', value: '1234' }],
};

const customerQuestion: SupportConversationMessage = {
  id: 'customer-question',
  type: SupportConversationMessageTypeEnum.USER_CREATED,
  createdBy: { type: IdentifierType.PartyId, value: OWNER_PARTY_ID },
  created: '2026-12-02T10:00:00+01:00',
  content: 'Hej<br>Finns det något nytt?',
  readBy: [{ identifier: { type: IdentifierType.PartyId, value: OWNER_PARTY_ID } }],
  attachments: [{ id: 'photo', fileName: 'foto.jpg' }],
};

const showErrand = async (shown: EnrichedSupportErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  render(<ErrandActivity />);
  fireEvent.click(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ }));
  return within(await screen.findByRole('list', { name: 'supporterrand:messages.external' }));
};

/** The channels "Nytt meddelande" offers, in order. */
const newMessageChannels = async (shown: EnrichedSupportErrand = errand) => {
  await showErrand(shown);
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
  return screen.getAllByRole('menuitem').map((item) => item.textContent);
};

const openNewMessage = async (shown: EnrichedSupportErrand = errand, channel = 'EMAIL') => {
  await showErrand(shown);
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
  fireEvent.click(screen.getByRole('menuitem', { name: `supporterrand:messages.via.${channel}` }));
  return within(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title_channel' }));
};

type Scope = BoundFunctions<typeof queries>;

/** Clicks "Lägg till" by the party list (0) or the field to type one in (1). */
const clickAdd = (modal: Scope, index: 0 | 1) => {
  const button = modal.getAllByRole('button', { name: 'supporterrand:messages.add' }).at(index);
  if (!button) throw new Error('No add button');
  fireEvent.click(button);
};

const fillIn = (modal: Scope, name: RegExp, value: string) => {
  fireEvent.change(modal.getByRole('textbox', { name }), { target: { value } });
};

describe('Meddelande', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useErrandStore.getState().reset();
    useUserStore.getState().setUser({ ...emptyUser, permissions: { canEditSupportManagement: true } });
    vi.mocked(getAdmins).mockResolvedValue([]);
    vi.mocked(getSupportNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getSupportAttachments).mockResolvedValue([{ id: 'drawing', fileName: 'ritning.pdf' }]);
    vi.mocked(getSupportMessages).mockResolvedValue([sms, question]);
    vi.mocked(setSupportMessageViewed).mockResolvedValue();
    vi.mocked(sendSupportEmail).mockResolvedValue();
    vi.mocked(sendSupportSms).mockResolvedValue();
    vi.mocked(sendSupportWebMessage).mockResolvedValue();
    vi.mocked(getSupportConversations).mockResolvedValue([]);
    vi.mocked(getSupportConversationMessages).mockResolvedValue([]);
    vi.mocked(findOrCreateExternalConversation).mockResolvedValue(CONVERSATION_ID);
    vi.mocked(sendSupportConversationMessage).mockResolvedValue();
    vi.mocked(markSupportConversationMessagesRead).mockResolvedValue();
    vi.mocked(getErrandRelations).mockResolvedValue([]);
    vi.mocked(getHandoverTargets).mockResolvedValue([]);
  });

  it('lists the threads, the latest first, with the party by name, and counts them on the tab', async () => {
    const list = await showErrand();

    const items = list.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Fråga om bygglov');
    expect(items[0]).toHaveTextContent('Företaget AB: Hur lång tid tar det?');
    expect(items[1]).toHaveTextContent('Vi ringer i morgon');
    expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ })).toHaveTextContent('2');
  });

  it('shows ten threads a page, and goes back to the first when the filter changes', async () => {
    vi.mocked(getSupportMessages).mockResolvedValue(
      Array.from({ length: 12 }, (_unused, index) => ({
        ...sms,
        communicationID: `sms-${String(index)}`,
        messageBody: `Sms ${String(index)}`,
        sent: `2026-11-${String(index + 10)}T10:00:00+01:00`,
      }))
    );
    const list = await showErrand();

    expect(list.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sida 2 av 2.' }));
    await waitFor(() => {
      expect(list.getAllByRole('listitem')).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:messages.channel/ }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'supporterrand:messages.type.SMS' }));
    await waitFor(() => {
      expect(list.getAllByRole('listitem')).toHaveLength(10);
    });
  });

  it('filters the threads by channel', async () => {
    const list = await showErrand();

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:messages.channel/ }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'supporterrand:messages.type.SMS' }));

    await waitFor(() => {
      expect(list.getAllByRole('listitem')).toHaveLength(1);
    });
    expect(list.getByRole('listitem')).toHaveTextContent('Vi ringer i morgon');
  });

  it('opens a thread in the side panel and marks its unread messages as read', async () => {
    const list = await showErrand();

    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));

    const panel = within(screen.getByRole('dialog', { name: 'Fråga om bygglov' }));
    expect(panel.getByText('Hur lång tid tar det?')).toBeInTheDocument();
    expect(panel.getByText('ritning.pdf')).toBeInTheDocument();
    await waitFor(() => {
      expect(setSupportMessageViewed).toHaveBeenCalledWith(ERRAND_ID, 'question', true);
    });

    fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.close' }));
    expect(screen.queryByRole('dialog', { name: 'Fråga om bygglov' })).not.toBeInTheDocument();
  });

  it('locks the page behind the panel while open, and closes it on Escape', async () => {
    const list = await showErrand();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    const panel = screen.getByRole('dialog', { name: 'Fråga om bygglov' });
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(panel, { key: 'Escape' });

    expect(screen.queryByRole('dialog', { name: 'Fråga om bygglov' })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('gives focus back to the thread when the panel closes', async () => {
    const list = await showErrand();
    const thread = list.getByRole('button', { name: /Fråga om bygglov/ });
    thread.focus();
    fireEvent.click(thread);
    expect(screen.getByRole('button', { name: 'supporterrand:messages.close' })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Fråga om bygglov' }), { key: 'Escape' });

    expect(thread).toHaveFocus();
  });

  it('replies to an email in the same thread, to the one who wrote it, with the thread quoted below', async () => {
    const list = await showErrand();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Fråga om bygglov' }));
    expect(panel.getByText('supporterrand:messages.reply_quote_note')).toBeInTheDocument();

    fireEvent.change(panel.getByRole('textbox', { name: 'supporterrand:messages.reply' }), {
      target: { value: 'Ungefär <två> veckor.' },
    });
    fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportEmail).toHaveBeenCalledWith(ERRAND_ID, {
        recipients: [CUSTOMER_EMAIL],
        subject: 'Sv: Fråga om bygglov',
        message: expect.stringMatching(
          /^Ungefär <två> veckor\.\n\n\n-----Ursprungligt meddelande-----\nFrån: .+\n[\s\S]*Hur lång tid tar det\?$/
        ) as string,
        htmlMessage: expect.stringMatching(
          /^<p>Ungefär &lt;två&gt; veckor\.<\/p><div style="border-top:[^"]*"><p><b>Från:<\/b>/
        ) as string,
        attachmentIds: [],
        replyTo: 'question',
      });
    });
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:messages.sent' });
  });

  it('folds what an email quotes, to be shown on request', async () => {
    vi.mocked(getSupportMessages).mockResolvedValue([
      {
        ...question,
        messageBody:
          'Tack!\n\n-----Ursprungligt meddelande-----\nFrån: arende@example.com\n\nVi har tagit emot ditt ärende.',
      },
    ]);
    const list = await showErrand();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Fråga om bygglov' }));
    expect(panel.getByText('Tack!')).toBeInTheDocument();
    expect(panel.queryByText(/Vi har tagit emot ditt ärende/)).not.toBeInTheDocument();

    fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.show_quote' }));

    // Each quoted email its own text, apart from its header; the header line itself left out.
    expect(panel.getByText('Vi har tagit emot ditt ärende.')).toBeInTheDocument();
    expect(panel.getByText('Från:')).toBeInTheDocument();
    expect(panel.queryByText(/Ursprungligt meddelande/)).not.toBeInTheDocument();
    expect(panel.getByRole('button', { name: 'supporterrand:messages.hide_quote' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('leaves out what a sent email quotes, as that is the thread above it', async () => {
    vi.mocked(getSupportMessages).mockResolvedValue([
      {
        ...question,
        direction: Direction.OUTBOUND,
        sender: 'arende@example.com',
        target: CUSTOMER_EMAIL,
        messageBody: 'Två veckor.\n\n\n-----Ursprungligt meddelande-----\nFrån: kund@example.com\n\nHur lång tid?',
      },
    ]);
    const list = await showErrand();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Fråga om bygglov' }));

    expect(panel.getByText('Två veckor.')).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'supporterrand:messages.show_quote' })).not.toBeInTheDocument();
    expect(panel.queryByText(/Hur lång tid\?/)).not.toBeInTheDocument();
  });

  it('says so when there are no channels to filter by', async () => {
    vi.mocked(getSupportMessages).mockResolvedValue([]);
    useErrandStore.getState().setErrand(errand);
    render(<ErrandActivity />);
    fireEvent.click(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ }));
    await screen.findByText('supporterrand:messages.empty');

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:messages.channel/ }));

    expect(screen.getByText('supporterrand:messages.no_channels')).toBeInTheDocument();
  });

  it('says so when there are no parties to filter by', async () => {
    vi.mocked(getSupportMessages).mockResolvedValue([{ ...sms, target: undefined }]);
    await showErrand();

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:messages.party/ }));

    expect(screen.getByText('supporterrand:messages.no_parties')).toBeInTheDocument();
  });

  it('starts from the primary stakeholder and sends one email each to a party and an address typed in', async () => {
    const modal = await openNewMessage();
    expect(modal.getByRole('button', { name: 'supporterrand:messages.remove_recipient' })).toHaveTextContent(
      CUSTOMER_EMAIL
    );

    fireEvent.change(modal.getByRole('combobox', { name: /supporterrand:messages.add_party/ }), {
      target: { value: CONTACT_EMAIL },
    });
    clickAdd(modal, 0);
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:messages.add_email/ }), {
      target: { value: TYPED_EMAIL },
    });
    clickAdd(modal, 1);
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    fireEvent.click(await modal.findByRole('checkbox', { name: 'ritning.pdf' }));
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportEmail).toHaveBeenCalledTimes(3);
    });
    expect(vi.mocked(sendSupportEmail).mock.calls.map(([, input]) => input.recipients)).toEqual([
      [CUSTOMER_EMAIL],
      [CONTACT_EMAIL],
      [TYPED_EMAIL],
    ]);
    expect(sendSupportEmail).toHaveBeenCalledWith(
      ERRAND_ID,
      expect.objectContaining({ subject: 'Ämne', message: 'Hej', attachmentIds: ['drawing'] })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'supporterrand:messages.new_title_channel' })
      ).not.toBeInTheDocument();
    });
  });

  it("does not start from a number an SMS can't be sent to, such as a landline", async () => {
    const modal = await openNewMessage(
      {
        ...errand,
        stakeholders: [
          {
            stakeholderKey: 'customer-key',
            role: 'PRIMARY',
            organizationName: 'Företaget AB',
            contactChannels: [{ type: 'Phone', value: '031-390 06 00' }],
          },
        ],
      },
      'SMS'
    );

    expect(modal.queryByRole('button', { name: 'supporterrand:messages.remove_recipient' })).not.toBeInTheDocument();
  });

  it('sends one SMS to each number, in international format, starting from the primary stakeholder', async () => {
    const modal = await openNewMessage(errand, 'SMS');

    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:messages.add_phone/ }), {
      target: { value: '070-174 06 36' },
    });
    clickAdd(modal, 1);
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportSms).toHaveBeenCalledTimes(2);
    });
    expect(sendSupportSms).toHaveBeenCalledWith(ERRAND_ID, { recipient: '+46701740605', message: 'Hej' });
    expect(sendSupportSms).toHaveBeenCalledWith(ERRAND_ID, { recipient: '+46701740636', message: 'Hej' });
  });

  it('puts a new file on the errand once, and sends it to each recipient by id', async () => {
    vi.mocked(uploadSupportAttachment).mockResolvedValue('uploaded');
    const modal = await openNewMessage();
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:messages.add_email/ }), {
      target: { value: TYPED_EMAIL },
    });
    clickAdd(modal, 1);
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    const file = new File(['%PDF'], 'beslut.pdf', { type: 'application/pdf' });
    fireEvent.change(modal.getByLabelText(/supporterrand:attachments.drop_title/), { target: { files: [file] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportEmail).toHaveBeenCalledTimes(2);
    });
    expect(uploadSupportAttachment).toHaveBeenCalledTimes(1);
    expect(uploadSupportAttachment).toHaveBeenCalledWith(ERRAND_ID, file, { channel: 'EMAIL' });
    expect(vi.mocked(sendSupportEmail).mock.calls.map(([, input]) => input.attachmentIds)).toEqual([
      ['uploaded'],
      ['uploaded'],
    ]);
  });

  it('does not put the file on the errand again when sending again to those it failed for', async () => {
    vi.mocked(uploadSupportAttachment).mockResolvedValue('uploaded');
    vi.mocked(sendSupportEmail).mockRejectedValueOnce(new Error('failed'));
    const modal = await openNewMessage();
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    const file = new File(['%PDF'], 'beslut.pdf', { type: 'application/pdf' });
    fireEvent.change(modal.getByLabelText(/supporterrand:attachments.drop_title/), { target: { files: [file] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:messages.send_failed' });
    });

    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportEmail).toHaveBeenCalledTimes(2);
    });
    expect(uploadSupportAttachment).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when a new file cannot be put on the errand', async () => {
    vi.mocked(uploadSupportAttachment).mockRejectedValue(new Error('failed'));
    const modal = await openNewMessage();
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    const file = new File(['%PDF'], 'beslut.pdf', { type: 'application/pdf' });
    fireEvent.change(modal.getByLabelText(/supporterrand:attachments.drop_title/), { target: { files: [file] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:messages.upload_failed' });
    });
    expect(sendSupportEmail).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title_channel' })).toBeInTheDocument();
  });

  it('keeps only the recipients it failed for, and says which', async () => {
    vi.mocked(sendSupportEmail).mockImplementation((_errandId, input) =>
      input.recipients[0] === TYPED_EMAIL ? Promise.reject(new Error('failed')) : Promise.resolve()
    );
    const modal = await openNewMessage();
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:messages.add_email/ }), {
      target: { value: TYPED_EMAIL },
    });
    clickAdd(modal, 1);
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:messages.send_failed' });
    });
    const left = modal.getAllByRole('button', { name: 'supporterrand:messages.remove_recipient' });
    expect(left.map((chip) => chip.textContent)).toEqual([TYPED_EMAIL]);
  });

  it('titles the dialog by the channel chosen, and gives focus back to the button when it closes', async () => {
    const modal = await openNewMessage(errand, 'SMS');

    expect(modal.queryByRole('combobox', { name: /supporterrand:messages.channel/ })).not.toBeInTheDocument();
    fireEvent.click(modal.getByRole('button', { name: 'common:cancel' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'supporterrand:messages.new_title' })).toHaveFocus();
    });
  });

  it('refuses an address that is not one, or is already added, and a message without recipients', async () => {
    const modal = await openNewMessage();
    const typed = modal.getByRole('textbox', { name: /supporterrand:messages.add_email/ });

    fireEvent.change(typed, { target: { value: 'inte-en-adress' } });
    clickAdd(modal, 1);
    expect(modal.getByRole('alert')).toHaveTextContent('supporterrand:messages.recipient_email_invalid');

    fireEvent.change(typed, { target: { value: CUSTOMER_EMAIL.toUpperCase() } });
    clickAdd(modal, 1);
    expect(modal.getByRole('alert')).toHaveTextContent('supporterrand:messages.recipient_duplicate');

    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.remove_recipient' }));
    fillIn(modal, /supporterrand:messages.subject/, 'Ämne');
    fillIn(modal, /supporterrand:messages.body/, 'Hej');
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

    expect(await modal.findByText('supporterrand:messages.recipient_none')).toBeInTheDocument();
    expect(sendSupportEmail).not.toHaveBeenCalled();
  });

  it('offers neither a new message nor a reply on a closed errand', async () => {
    const list = await showErrand({ ...errand, status: 'SOLVED' });

    expect(screen.queryByRole('button', { name: 'supporterrand:messages.new_title' })).not.toBeInTheDocument();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    expect(
      within(screen.getByRole('dialog', { name: 'Fråga om bygglov' })).queryByRole('textbox', {
        name: 'supporterrand:messages.reply',
      })
    ).not.toBeInTheDocument();
  });

  describe('Mina sidor and e-service', () => {
    const showConversation = () => {
      vi.mocked(getSupportConversations).mockResolvedValue([
        { id: CONVERSATION_ID, type: SupportConversationTypeEnum.EXTERNAL },
      ]);
      vi.mocked(getSupportConversationMessages).mockResolvedValue([
        customerQuestion,
        { id: 'system', type: SupportConversationMessageTypeEnum.SYSTEM_CREATED, content: 'Ärendet skapades' },
      ]);
    };

    it('lists the conversation on Mina sidor as a thread, by the party, and counts its messages on the tab', async () => {
      showConversation();
      const list = await showErrand(withOwnerOnMinaSidor(errand));

      const items = list.getAllByRole('listitem');
      expect(items[0]).toHaveTextContent('supporterrand:messages.type.MINA_SIDOR');
      expect(items[0]).toHaveTextContent('Företaget AB: Hej');
      expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ })).toHaveTextContent('3');
    });

    describe('with a related errand', () => {
      const fromOtherHandler: SupportConversationMessage = {
        id: 'from-other-handler',
        type: SupportConversationMessageTypeEnum.USER_CREATED,
        createdBy: { type: IdentifierType.AdAccount, value: 'other-handler' },
        created: '2026-12-03T10:00:00+01:00',
        content: 'Vi tittar på det',
      };
      const showUppdrag = (relationIds = ['outgoing']) => {
        vi.mocked(getSupportConversations).mockResolvedValue([
          { id: 'internal', type: SupportConversationTypeEnum.INTERNAL, topic: 'Överlämning', relationIds },
        ]);
        vi.mocked(getSupportConversationMessages).mockResolvedValue([fromOtherHandler]);
        vi.mocked(getErrandRelations).mockResolvedValue([
          {
            id: 'outgoing',
            type: 'HANDOVER',
            direction: ErrandRelationDirectionEnum.OUTGOING,
            removable: false,
            related: { resourceId: 'other', type: 'case', service: 'supportmanagement', namespace: 'AOT' },
            relatedErrand: { errandNumber: 'KC-2020-000001' },
            relatedTitle: 'Nytt ärende',
          },
        ]);
      };
      const uppdragThreads = () =>
        within(screen.getByRole('list', { name: 'supporterrand:messages.internal' })).getAllByRole('listitem');

      it('counts the messages on the tab before it is opened', async () => {
        showUppdrag();
        useErrandStore.getState().setErrand(errand);
        render(<ErrandActivity />);

        await waitFor(() => {
          expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ })).toHaveTextContent('3');
        });
      });

      it('lists the threads with a related errand apart from the others, under Internt', async () => {
        showUppdrag();
        const external = await showErrand();

        expect(uppdragThreads()).toHaveLength(1);
        expect(external.queryByText(/KC-2020-000001/)).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'supporterrand:messages.internal' })).toBeInTheDocument();
      });

      it('lists the conversation as a thread named by the errand, unread, and counts it on the tab', async () => {
        showUppdrag();
        await showErrand();

        const [thread] = uppdragThreads();
        expect(thread).toHaveTextContent('KC-2020-000001 – Nytt ärende');
        expect(thread).toHaveTextContent('supporterrand:messages.unread');
        expect(thread).toHaveTextContent('Vi tittar på det');
        expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ })).toHaveTextContent('3');
      });

      it('names the other handler by the name the backend found, else by their account', async () => {
        showUppdrag();
        vi.mocked(getSupportConversationMessages).mockResolvedValue([
          fromOtherHandler,
          {
            ...fromOtherHandler,
            id: 'named',
            createdBy: { type: IdentifierType.AdAccount, value: 'named-handler' },
            senderName: 'Handläggare Exempel',
          },
        ]);
        await showErrand();

        const [thread] = uppdragThreads();
        expect(thread).toHaveTextContent('Handläggare Exempel');
        expect(thread).toHaveTextContent('other-handler');
        expect(thread).not.toHaveTextContent('named-handler');
      });

      it('replies in the same conversation, as HTML', async () => {
        showUppdrag();
        vi.mocked(markSupportConversationMessagesRead).mockResolvedValue();
        await showErrand();
        fireEvent.click(within(uppdragThreads()[0] ?? document.body).getByRole('button'));
        const panel = within(screen.getByRole('dialog', { name: /KC-2020-000001/ }));

        fireEvent.change(panel.getByRole('textbox', { name: 'supporterrand:messages.reply' }), {
          target: { value: 'Tack\nför svaret' },
        });
        fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.send' }));

        await waitFor(() => {
          expect(sendSupportConversationMessage).toHaveBeenCalledWith(errand.id, 'internal', {
            content: '<p>Tack<br>för svaret</p>',
            attachmentIds: [],
          });
        });
      });

      it('offers a new message to an uppdrag only when the errand has one whose errand is known', async () => {
        expect(await newMessageChannels()).not.toContain('supporterrand:messages.via.RELATED_ERRAND');
        cleanup();

        showUppdrag();
        await showErrand();
        fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
        expect(
          await screen.findByRole('menuitem', { name: 'supporterrand:messages.via.RELATED_ERRAND' })
        ).toBeVisible();
      });

      it('offers a new message to an uppdrag sent while the errand is open, without reading it again', async () => {
        await showErrand();
        showUppdrag();
        act(() => {
          useErrandStore.getState().relationsChanged();
        });

        fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
        expect(
          await screen.findByRole('menuitem', { name: 'supporterrand:messages.via.RELATED_ERRAND' })
        ).toBeVisible();
      });

      it('writes to the uppdrag chosen in the conversation held for its relation, named as Draken names it', async () => {
        showUppdrag();
        vi.mocked(findOrCreateRelatedConversation).mockResolvedValue('internal');
        await showErrand({ ...errand, errandNumber: 'KC-2020-000002' });
        fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'supporterrand:messages.via.RELATED_ERRAND' }));
        const modal = within(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title_channel' }));

        expect(modal.getByRole('combobox', { name: 'supporterrand:messages.related_errand' })).toHaveTextContent(
          'KC-2020-000001 – Nytt ärende (AOT)'
        );
        fillIn(modal, /supporterrand:messages.body/, 'Hur går det?');
        fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

        await waitFor(() => {
          expect(sendSupportConversationMessage).toHaveBeenCalledWith(errand.id, 'internal', {
            content: '<p>Hur går det?</p>',
            attachmentIds: [],
          });
        });
        expect(findOrCreateRelatedConversation).toHaveBeenCalledWith(
          errand.id,
          'outgoing',
          'KC-2020-000002 - KC-2020-000001'
        );
      });

      it('names the thread by its topic when its errand is not known', async () => {
        showUppdrag(['unknown-relation']);
        await showErrand();

        expect(uppdragThreads()[0]).toHaveTextContent('Överlämning');
      });

      it('shows the threads and counts them without waiting for the relations, and names the errand once they come', async () => {
        showUppdrag();
        const relations = await getErrandRelations('');
        let relationsRead: (read: typeof relations) => void = () => undefined;
        vi.mocked(getErrandRelations).mockReturnValue(
          new Promise((resolve) => {
            relationsRead = resolve;
          })
        );
        await showErrand();

        expect(uppdragThreads()[0]).toHaveTextContent('Överlämning');
        expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ })).toHaveTextContent('3');

        relationsRead(relations);
        await waitFor(() => {
          expect(uppdragThreads()[0]).toHaveTextContent('KC-2020-000001 – Nytt ärende');
        });
      });

      it('marks the thread read in its conversation when opened', async () => {
        showUppdrag();
        vi.mocked(markSupportConversationMessagesRead).mockResolvedValue();
        await showErrand();

        fireEvent.click(within(uppdragThreads()[0] ?? document.body).getByRole('button'));

        await waitFor(() => {
          expect(markSupportConversationMessagesRead).toHaveBeenCalledWith(errand.id, 'internal', [
            'from-other-handler',
          ]);
        });
      });
    });

    it('names one writing for the case owner by the name the backend found, and one it found none for as unknown', async () => {
      const writtenBy = (id: string, partyId: string, senderName?: string): SupportConversationMessage => ({
        ...customerQuestion,
        id,
        createdBy: { type: IdentifierType.PartyId, value: partyId },
        senderName,
      });
      vi.mocked(getSupportConversations).mockResolvedValue([
        { id: CONVERSATION_ID, type: SupportConversationTypeEnum.EXTERNAL },
      ]);
      vi.mocked(getSupportConversationMessages).mockResolvedValue([
        writtenBy('by-employee', 'employee-party-id', 'Anna Andersson'),
        { ...writtenBy('by-protected', 'protected-party-id'), created: '2026-12-03T10:00:00+01:00' },
      ]);
      const list = await showErrand(withOwnerOnMinaSidor(errand));

      expect(list.getByRole('button', { name: /supporterrand:messages.type.MINA_SIDOR/ })).toHaveTextContent(
        'supporterrand:messages.unknown: Hej'
      );
      fireEvent.click(list.getByRole('button', { name: /supporterrand:messages.type.MINA_SIDOR/ }));
      const panel = within(screen.getByRole('dialog', { name: /supporterrand:messages.type/ }));
      expect(panel.getByText(/^Anna Andersson ·/)).toBeInTheDocument();
      expect(panel.getByText(/^supporterrand:messages.unknown ·/)).toBeInTheDocument();
      expect(screen.queryByText(/party-id/)).not.toBeInTheDocument();
    });

    it('marks what the party wrote on Mina sidor as read in the conversation when opened', async () => {
      showConversation();
      const list = await showErrand(withOwnerOnMinaSidor(errand));

      fireEvent.click(list.getByRole('button', { name: /supporterrand:messages.type.MINA_SIDOR/ }));

      await waitFor(() => {
        expect(markSupportConversationMessagesRead).toHaveBeenCalledWith(ERRAND_ID, CONVERSATION_ID, [
          'customer-question',
        ]);
      });
      expect(setSupportMessageViewed).not.toHaveBeenCalled();
    });

    it("shows another handler's message as received and unread, by name, and what only they read as unread", async () => {
      useUserStore.getState().setUser({
        ...emptyUser,
        username: 'my-account',
        permissions: { canEditSupportManagement: true },
      });
      vi.mocked(getAdmins).mockResolvedValue([{ name: 'colleague-account', displayName: 'Kollega Kollegasson' }]);
      const byHandler = (id: string, account: string, created: string): SupportConversationMessage => ({
        id,
        type: SupportConversationMessageTypeEnum.USER_CREATED,
        createdBy: { type: IdentifierType.AdAccount, value: account },
        created,
        content: id,
        readBy: [{ identifier: { type: IdentifierType.AdAccount, value: account } }],
      });
      vi.mocked(getSupportConversations).mockResolvedValue([
        { id: CONVERSATION_ID, type: SupportConversationTypeEnum.EXTERNAL },
      ]);
      vi.mocked(getSupportConversationMessages).mockResolvedValue([
        {
          ...customerQuestion,
          readBy: [{ identifier: { type: IdentifierType.AdAccount, value: 'colleague-account' } }],
        },
        byHandler('by-colleague', 'colleague-account', '2026-12-02T11:00:00+01:00'),
        byHandler('by-me', 'my-account', '2026-12-02T12:00:00+01:00'),
      ]);
      const list = await showErrand(withOwnerOnMinaSidor(errand));

      fireEvent.click(list.getByRole('button', { name: /supporterrand:messages.type.MINA_SIDOR/ }));
      const panel = within(screen.getByRole('dialog', { name: /supporterrand:messages.type/ }));

      expect(await panel.findByText(/^Kollega Kollegasson ·/)).toBeInTheDocument();
      expect(panel.getByText(/^supporterrand:messages.to/)).toBeInTheDocument();
      await waitFor(() => {
        expect(markSupportConversationMessagesRead).toHaveBeenCalledWith(ERRAND_ID, CONVERSATION_ID, [
          'customer-question',
          'by-colleague',
        ]);
      });
      fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.close' }));
      fireEvent.click(screen.getByRole('button', { name: /supporterrand:messages.party/ }));
      expect(screen.queryByRole('menuitemcheckbox', { name: 'Kollega Kollegasson' })).not.toBeInTheDocument();
    });

    it('replies on Mina sidor in the same conversation, as HTML', async () => {
      showConversation();
      const list = await showErrand(withOwnerOnMinaSidor(errand));
      fireEvent.click(list.getByRole('button', { name: /supporterrand:messages.type.MINA_SIDOR/ }));
      const panel = within(screen.getByRole('dialog', { name: /supporterrand:messages.type/ }));

      fireEvent.change(panel.getByRole('textbox', { name: 'supporterrand:messages.reply' }), {
        target: { value: 'Inget nytt\nän' },
      });
      fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.send' }));

      await waitFor(() => {
        expect(sendSupportConversationMessage).toHaveBeenCalledWith(ERRAND_ID, CONVERSATION_ID, {
          content: '<p>Inget nytt<br>än</p>',
          attachmentIds: [],
        });
      });
      expect(findOrCreateExternalConversation).not.toHaveBeenCalled();
    });

    const channels = (...types: string[]) => types.map((type) => `supporterrand:messages.via.${type}`);

    it('always offers email and SMS, and Mina sidor only with a case owner with a party id, not on an errand from an internal e-service', async () => {
      expect(await newMessageChannels()).toEqual(channels('EMAIL', 'SMS'));
      cleanup();

      expect(await newMessageChannels(withOwnerOnMinaSidor(errand))).toEqual(channels('EMAIL', 'MINA_SIDOR', 'SMS'));
      cleanup();

      const internal = withOwnerOnMinaSidor({ ...fromEService, channel: 'ESERVICE_INTERNAL' });
      expect(await newMessageChannels(internal)).toEqual(channels('EMAIL', 'WEB_MESSAGE', 'SMS'));
      cleanup();

      expect(await newMessageChannels(withOwnerOnMinaSidor(fromEService))).toEqual(
        channels('EMAIL', 'MINA_SIDOR', 'WEB_MESSAGE', 'SMS')
      );
    });

    it('sends on Mina sidor without recipients to pick, in the conversation found or started, with a file', async () => {
      vi.mocked(uploadSupportAttachment).mockResolvedValue('uploaded');
      const modal = await openNewMessage(withOwnerOnMinaSidor(errand), 'MINA_SIDOR');

      expect(modal.queryByRole('combobox', { name: /supporterrand:messages.channel/ })).not.toBeInTheDocument();
      expect(modal.queryByRole('combobox', { name: /supporterrand:messages.add_party/ })).not.toBeInTheDocument();
      expect(modal.queryByRole('textbox', { name: /supporterrand:messages.subject/ })).not.toBeInTheDocument();
      fillIn(modal, /supporterrand:messages.body/, 'Hej');
      const file = new File(['%PDF'], 'beslut.pdf', { type: 'application/pdf' });
      fireEvent.change(modal.getByLabelText(/supporterrand:attachments.drop_title/), { target: { files: [file] } });
      fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

      await waitFor(() => {
        expect(sendSupportConversationMessage).toHaveBeenCalledWith(ERRAND_ID, CONVERSATION_ID, {
          content: '<p>Hej</p>',
          attachmentIds: ['uploaded'],
        });
      });
      expect(findOrCreateExternalConversation).toHaveBeenCalledWith(ERRAND_ID, 'Mina sidor');
      expect(uploadSupportAttachment).toHaveBeenCalledWith(ERRAND_ID, file, { channel: 'MY_PAGES' });
      await waitFor(() => {
        expect(
          screen.queryByRole('dialog', { name: 'supporterrand:messages.new_title_channel' })
        ).not.toBeInTheDocument();
      });
    });

    it('sends a web message to the e-service the errand came from', async () => {
      const modal = await openNewMessage(fromEService, 'WEB_MESSAGE');

      fillIn(modal, /supporterrand:messages.body/, 'Hej');
      fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

      await waitFor(() => {
        expect(sendSupportWebMessage).toHaveBeenCalledWith(ERRAND_ID, { message: 'Hej', attachmentIds: [] });
      });
    });

    it('does not offer E-tjänst on an e-service errand without the case id, such as one given the channel by hand', async () => {
      expect(await newMessageChannels({ ...fromEService, externalTags: [] })).toEqual(channels('EMAIL', 'SMS'));
    });

    it('replies to a web message only where it reaches the e-service', async () => {
      vi.mocked(getSupportMessages).mockResolvedValue([
        { ...question, communicationID: 'web', communicationType: MessageType.WEB_MESSAGE, subject: undefined },
      ]);
      const reply = async (shown: EnrichedSupportErrand) => {
        const list = await showErrand(shown);
        fireEvent.click(list.getByRole('button', { name: /supporterrand:messages.type.WEB_MESSAGE/ }));
        return within(screen.getByRole('dialog', { name: /supporterrand:messages.type/ })).queryByRole('textbox', {
          name: 'supporterrand:messages.reply',
        });
      };

      expect(await reply({ ...fromEService, externalTags: [] })).not.toBeInTheDocument();
      cleanup();
      expect(await reply(fromEService)).toBeInTheDocument();
    });

    it('says which channel failed when a message without recipients could not be sent', async () => {
      vi.mocked(sendSupportWebMessage).mockRejectedValue(new Error('failed'));
      const modal = await openNewMessage(fromEService, 'WEB_MESSAGE');
      fillIn(modal, /supporterrand:messages.body/, 'Hej');
      fireEvent.click(modal.getByRole('button', { name: 'supporterrand:messages.send' }));

      await waitFor(() => {
        expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:messages.send_failed_channel' });
      });
      expect(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title_channel' })).toBeInTheDocument();
    });
  });
});
