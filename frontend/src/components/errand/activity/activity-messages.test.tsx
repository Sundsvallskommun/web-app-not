import {
  EnrichedSupportErrand,
  SupportCommunication,
  SupportCommunicationCommunicationTypeEnum as MessageType,
  SupportCommunicationDirectionEnum as Direction,
} from '@data-contracts/backend/data-contracts';
import { getSupportAttachments, uploadSupportAttachment } from '@services/supportmanagement/support-attachment-service';
import {
  getSupportMessages,
  sendSupportEmail,
  sendSupportSms,
  setSupportMessageViewed,
} from '@services/supportmanagement/support-message-service';
import { getSupportNotes } from '@services/supportmanagement/support-note-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useUserStore } from '@stores/index';
import { BoundFunctions, fireEvent, queries, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandActivity from './errand-activity.component';

vi.mock('@services/supportmanagement/support-message-service', () => ({
  getSupportMessages: vi.fn(),
  setSupportMessageViewed: vi.fn(),
  getSupportMessageAttachmentFile: vi.fn(),
  sendSupportEmail: vi.fn(),
  sendSupportSms: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-note-service', () => ({ getSupportNotes: vi.fn() }));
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
      role: 'PRIMARY',
      organizationName: 'Företaget AB',
      contactChannels: [
        { type: 'Email', value: CUSTOMER_EMAIL },
        { type: 'Phone', value: '070-174 06 05' },
      ],
    },
    {
      role: 'CONTACT',
      firstName: 'Per',
      lastName: 'Hallqvist',
      contactChannels: [{ type: 'EMAIL', value: CONTACT_EMAIL }],
    },
  ],
};

const showErrand = async (shown: EnrichedSupportErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  render(<ErrandActivity />);
  fireEvent.click(screen.getByRole('tab', { name: /supporterrand:activity.tabs.messages/ }));
  return within(await screen.findByRole('list', { name: 'supporterrand:activity.tabs.messages' }));
};

const openNewMessage = async () => {
  await showErrand();
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
  return within(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title' }));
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

  it('replies to an email in the same thread, to the one who wrote it', async () => {
    const list = await showErrand();
    fireEvent.click(list.getByRole('button', { name: /Fråga om bygglov/ }));
    const panel = within(screen.getByRole('dialog', { name: 'Fråga om bygglov' }));

    fireEvent.change(panel.getByRole('textbox', { name: 'supporterrand:messages.reply' }), {
      target: { value: 'Ungefär <två> veckor.' },
    });
    fireEvent.click(panel.getByRole('button', { name: 'supporterrand:messages.send' }));

    await waitFor(() => {
      expect(sendSupportEmail).toHaveBeenCalledWith(ERRAND_ID, {
        recipients: [CUSTOMER_EMAIL],
        subject: 'Sv: Fråga om bygglov',
        message: 'Ungefär <två> veckor.',
        htmlMessage: '<p>Ungefär &lt;två&gt; veckor.</p>',
        attachmentIds: [],
        replyTo: 'question',
      });
    });
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:messages.sent' });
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
      expect(screen.queryByRole('dialog', { name: 'supporterrand:messages.new_title' })).not.toBeInTheDocument();
    });
  });

  it("does not start from a number an SMS can't be sent to, such as a landline", async () => {
    await showErrand({
      ...errand,
      stakeholders: [
        {
          role: 'PRIMARY',
          organizationName: 'Företaget AB',
          contactChannels: [{ type: 'Phone', value: '031-390 06 00' }],
        },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:messages.new_title' }));
    const modal = within(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title' }));

    fireEvent.change(modal.getByRole('combobox', { name: /supporterrand:messages.channel/ }), {
      target: { value: 'SMS' },
    });

    expect(modal.queryByRole('button', { name: 'supporterrand:messages.remove_recipient' })).not.toBeInTheDocument();
  });

  it('sends one SMS to each number, in international format, starting from the primary stakeholder', async () => {
    const modal = await openNewMessage();

    fireEvent.change(modal.getByRole('combobox', { name: /supporterrand:messages.channel/ }), {
      target: { value: 'SMS' },
    });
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
    expect(screen.getByRole('dialog', { name: 'supporterrand:messages.new_title' })).toBeInTheDocument();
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
});
