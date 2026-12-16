import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import {
  createSupportNote,
  deleteSupportNote,
  getSupportNotes,
  updateSupportNote,
  uploadSupportNoteAttachment,
} from '@services/supportmanagement/support-note-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useMetadataStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockColleagueAdDisplayName, mockColleagueAdUsername } from '@utils/test/mock-data';
import { AxiosError, AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandActivity from './errand-activity.component';

vi.mock('@services/supportmanagement/support-note-service', () => ({
  getSupportNotes: vi.fn(),
  createSupportNote: vi.fn(),
  updateSupportNote: vi.fn(),
  deleteSupportNote: vi.fn(),
  uploadSupportNoteAttachment: vi.fn(),
  removeSupportNoteAttachment: vi.fn(),
}));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));
vi.mock('@services/supportmanagement/support-message-service', () => ({
  getSupportMessages: () => Promise.resolve([]),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedGet = vi.mocked(getSupportNotes);
const mockedCreate = vi.mocked(createSupportNote);
const mockedUpdate = vi.mocked(updateSupportNote);
const mockedDelete = vi.mocked(deleteSupportNote);
const mockedUpload = vi.mocked(uploadSupportNoteAttachment);

const ERRAND_ID = 'errand-id';
const meeting = {
  id: 'meeting',
  version: 3,
  category: 'MEETING',
  subject: 'Uppstartsmöte',
  body: 'Gick igenom ansökan',
  participants: [{ name: 'Kim Testsson' }],
  createdBy: mockColleagueAdUsername,
  created: '2026-12-09T08:47:00+01:00',
};
const call = {
  id: 'call',
  version: 1,
  category: 'PHONE_CALL',
  subject: 'Samtal',
  body: 'Ringde',
  createdBy: 'unknown01',
};
const errand: EnrichedSupportErrand = { id: ERRAND_ID, version: 7, status: 'ONGOING' };

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, { status } as AxiosResponse);

const showErrand = (shown: EnrichedSupportErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  render(<ErrandActivity />);
};

const notesList = async () => within(await screen.findByRole('list', { name: 'supporterrand:activity.tabs.notes' }));
const dialog = (name: string) => within(screen.getByRole('dialog', { name }));
const field = (modal: ReturnType<typeof dialog>, name: RegExp) => modal.getByRole('textbox', { name });

const openMenu = (choice: 'edit' | 'remove') => {
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:notes.more_choices' }));
  fireEvent.click(screen.getByRole('menuitem', { name: `supporterrand:notes.${choice}` }));
};

describe('Anteckningar', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useErrandStore.getState().reset();
    useUserStore.getState().setUser({ ...emptyUser, permissions: { canEditSupportManagement: true } });
    useMetadataStore.getState().setSupportMetadata({
      noteCategories: [
        { name: 'PHONE_CALL', displayName: 'Telefonsamtal', sortOrder: 1 },
        { name: 'MEETING', displayName: 'Möte', sortOrder: 2 },
      ],
    });
    vi.mocked(getAdmins).mockResolvedValue([
      { name: mockColleagueAdUsername, displayName: mockColleagueAdDisplayName },
    ]);
    mockedGet.mockResolvedValue({ notes: [meeting] });
  });

  it('lists the notes with their writer, type, participants, subject and text, and counts them on the tab', async () => {
    showErrand();

    const list = await notesList();
    expect(await list.findByText(mockColleagueAdDisplayName)).toBeInTheDocument();
    expect(list.getByText('Möte')).toBeInTheDocument();
    expect(list.getByText('Kim Testsson')).toBeInTheDocument();
    expect(list.getByText('Uppstartsmöte')).toBeInTheDocument();
    expect(list.getByText('Gick igenom ansökan')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /supporterrand:activity.tabs.notes/ })).toHaveTextContent('1');
    expect(mockedGet).toHaveBeenCalledWith(ERRAND_ID);
  });

  it('shortens a long note, shows all of it on request and shortens it again', async () => {
    const longBody = `Början. ${'Lång text om ärendet. '.repeat(40)}Slutet.`;
    mockedGet.mockResolvedValue({ notes: [{ ...meeting, body: longBody }] });
    showErrand();
    const list = await notesList();

    expect(list.queryByText(/Slutet\./)).not.toBeInTheDocument();
    const toggle = list.getByRole('button', { name: 'supporterrand:notes.show_all' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(list.getByText(/Slutet\./)).toBeInTheDocument();
    expect(list.getByRole('button', { name: 'supporterrand:notes.show_less' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    fireEvent.click(list.getByRole('button', { name: 'supporterrand:notes.show_less' }));
    expect(list.queryByText(/Slutet\./)).not.toBeInTheDocument();
  });

  it('shows a short note whole, without a button for more', async () => {
    showErrand();

    expect(await (await notesList()).findByText('Gick igenom ansökan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:notes.show_all' })).not.toBeInTheDocument();
  });

  it("shows the writer's username when their name is not known", async () => {
    mockedGet.mockResolvedValue({ notes: [call] });
    showErrand();

    expect(await (await notesList()).findByText('unknown01')).toBeInTheDocument();
  });

  it('filters the notes by type', async () => {
    mockedGet.mockResolvedValue({ notes: [meeting, call] });
    showErrand();
    await notesList();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:notes.category' }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Telefonsamtal' }));

    await waitFor(() => {
      expect(screen.queryByText('Uppstartsmöte')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Samtal')).toBeInTheDocument();
  });

  it('adds a note with its type, subject, participants, text and files, and reads the notes again', async () => {
    mockedCreate.mockResolvedValue('new');
    mockedUpload.mockResolvedValue();
    showErrand();
    await notesList();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:notes.new' }));
    const modal = dialog('supporterrand:notes.add_title');
    fireEvent.change(modal.getByRole('combobox', { name: /supporterrand:notes.category/ }), {
      target: { value: 'PHONE_CALL' },
    });
    fireEvent.change(field(modal, /supporterrand:notes.subject/), { target: { value: 'Samtal med sökanden' } });
    fireEvent.change(field(modal, /supporterrand:notes.participants/), {
      target: { value: 'Kim Testsson, Alex Prov' },
    });
    fireEvent.change(field(modal, /supporterrand:notes.body/), { target: { value: 'Ringde om ritningen' } });
    const file = new File(['%PDF'], 'protokoll.pdf', { type: 'application/pdf' });
    fireEvent.change(modal.getByLabelText(/supporterrand:attachments.drop_title/), { target: { files: [file] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:notes.add' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:notes.add_title' })).not.toBeInTheDocument();
    });
    expect(mockedCreate).toHaveBeenCalledWith(ERRAND_ID, {
      category: 'PHONE_CALL',
      subject: 'Samtal med sökanden',
      body: 'Ringde om ritningen',
      participants: [{ name: 'Kim Testsson' }, { name: 'Alex Prov' }],
    });
    expect(mockedUpload).toHaveBeenCalledWith(ERRAND_ID, 'new', file);
    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:notes.added' });
  });

  it('requires a type, a subject and a text', async () => {
    showErrand();
    await notesList();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:notes.new' }));
    const modal = dialog('supporterrand:notes.add_title');
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:notes.add' }));

    expect(await modal.findByText('supporterrand:notes.category_required')).toBeInTheDocument();
    expect(modal.getByText('supporterrand:notes.subject_required')).toBeInTheDocument();
    expect(modal.getByText('supporterrand:notes.body_required')).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('changes a note against its own version, sending only what changed', async () => {
    mockedUpdate.mockResolvedValue({ ...meeting, subject: 'Uppföljning' });
    showErrand();
    await notesList();

    openMenu('edit');
    const modal = dialog('supporterrand:notes.edit_title');
    fireEvent.change(field(modal, /supporterrand:notes.subject/), { target: { value: 'Uppföljning' } });
    fireEvent.click(modal.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledWith(ERRAND_ID, 'meeting', 3, { subject: 'Uppföljning' });
    });
  });

  it('keeps what the handler wrote when someone else changed the note, and saves it over theirs on request', async () => {
    mockedUpdate.mockRejectedValueOnce(httpError(412)).mockResolvedValue({ ...meeting, version: 5 });
    showErrand();
    await notesList();

    openMenu('edit');
    // Someone else saves a version of their own meanwhile.
    mockedGet.mockResolvedValue({ notes: [{ ...meeting, body: 'Deras text', version: 4 }] });
    const modal = dialog('supporterrand:notes.edit_title');
    fireEvent.change(field(modal, /supporterrand:notes.subject/), { target: { value: 'Uppföljning' } });
    fireEvent.click(modal.getByRole('button', { name: 'common:save' }));

    expect(await modal.findByRole('alert')).toHaveTextContent('supporterrand:notes.conflict_changed');
    expect(field(modal, /supporterrand:notes.subject/)).toHaveValue('Uppföljning');
    expect(toast).not.toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:notes.conflict' });

    fireEvent.click(modal.getByRole('button', { name: 'common:save' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:notes.edit_title' })).not.toBeInTheDocument();
    });
    // Only what the handler changed, against the version read since: their text stays.
    expect(mockedUpdate).toHaveBeenLastCalledWith(ERRAND_ID, 'meeting', 4, { subject: 'Uppföljning' });
  });

  it('keeps what the handler wrote, but cannot save it, when someone else removed the note', async () => {
    mockedUpdate.mockRejectedValue(httpError(404));
    showErrand();
    await notesList();

    openMenu('edit');
    mockedGet.mockResolvedValue({ notes: [] });
    const modal = dialog('supporterrand:notes.edit_title');
    fireEvent.change(field(modal, /supporterrand:notes.subject/), { target: { value: 'Uppföljning' } });
    fireEvent.click(modal.getByRole('button', { name: 'common:save' }));

    expect(await modal.findByRole('alert')).toHaveTextContent('supporterrand:notes.conflict_removed');
    expect(field(modal, /supporterrand:notes.subject/)).toHaveValue('Uppföljning');
    expect(modal.getByRole('button', { name: 'common:save' })).toBeDisabled();
  });

  it('shows ten notes a page, and goes back to the first when the filter changes', async () => {
    const notes = Array.from({ length: 12 }, (_, index) => ({
      ...call,
      id: `call-${String(index)}`,
      subject: `Samtal ${String(index + 1)}`,
    }));
    mockedGet.mockResolvedValue({ notes });
    showErrand();

    const list = await notesList();
    expect(list.getAllByRole('listitem')).toHaveLength(10);
    expect(list.queryByText('Samtal 11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Sida 2 av 2.' }));
    expect(await (await notesList()).findByText('Samtal 11')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:notes.category' }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Telefonsamtal' }));
    expect(await (await notesList()).findByText('Samtal 1')).toBeInTheDocument();
  });

  it('removes a note once the handler confirms', async () => {
    mockedDelete.mockResolvedValue();
    showErrand();
    await notesList();

    openMenu('remove');
    mockedGet.mockResolvedValue({ notes: [] });
    fireEvent.click(
      dialog('supporterrand:notes.remove_title').getByRole('button', { name: 'supporterrand:notes.remove' })
    );

    expect(await screen.findByText('supporterrand:notes.empty')).toBeInTheDocument();
    expect(mockedDelete).toHaveBeenCalledWith(ERRAND_ID, 'meeting', 3);
  });

  it('shows the notes of a closed errand without letting them change', async () => {
    showErrand({ ...errand, status: 'SOLVED' });

    expect(await (await notesList()).findByText('Uppstartsmöte')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:notes.new' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:notes.more_choices' })).not.toBeInTheDocument();
  });

  it('says so when the notes cannot be read', async () => {
    mockedGet.mockRejectedValue(new Error('500'));
    showErrand();

    expect(await screen.findByText('supporterrand:notes.load_failed')).toBeInTheDocument();
  });
});
