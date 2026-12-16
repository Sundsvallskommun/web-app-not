import {
  NewSupportAttachmentInputChannelEnum,
  SupportErrandAttachment,
  SupportErrandAttachmentChannelEnum,
} from '@data-contracts/backend/data-contracts';
import {
  deleteSupportAttachment,
  getSupportAttachments,
  updateSupportAttachmentPurpose,
  uploadSupportAttachment,
} from '@services/supportmanagement/support-attachment-service';
import { useMetadataStore } from '@stores/index';
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandAttachments from './errand-attachments.component';

vi.mock('@services/supportmanagement/support-attachment-service', () => ({
  getSupportAttachments: vi.fn(),
  uploadSupportAttachment: vi.fn(),
  updateSupportAttachmentPurpose: vi.fn(),
  deleteSupportAttachment: vi.fn(),
  getSupportAttachmentFile: vi.fn(),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedList = vi.mocked(getSupportAttachments);
const mockedUpload = vi.mocked(uploadSupportAttachment);
const mockedPurpose = vi.mocked(updateSupportAttachmentPurpose);
const mockedDelete = vi.mocked(deleteSupportAttachment);

const ERRAND_ID = 'errand-id';
const PURPOSE = { id: 'purpose-id', name: 'PRESENTATION', displayName: 'Presentation' };

const attachment = (
  id: string,
  day: number,
  extra: Partial<SupportErrandAttachment> = {}
): SupportErrandAttachment => ({
  id,
  fileName: `${id}.pdf`,
  fileSize: 2_516_582,
  mimeType: 'application/pdf',
  channel: SupportErrandAttachmentChannelEnum.WEB_UI,
  received: `2026-12-${String(day).padStart(2, '0')}T08:00:00+01:00`,
  ...extra,
});

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));

/** The sidebar's list of the newest attachments, once they are read. */
const sidebarList = async () => within(await screen.findByRole('list', { name: 'supporterrand:sidebar.attachments' }));

const pick = (files: File[]) => {
  const input = document.querySelector<HTMLInputElement>('input[type=file]');
  if (!input) throw new Error('No file input');
  fireEvent.change(input, { target: { files } });
};

/** Says every picked file in the upload dialog came in by e-mail. */
const chooseChannels = (upload: ReturnType<typeof dialog>) => {
  for (const select of upload.getAllByRole('combobox', { name: 'supporterrand:attachments.channel_for' })) {
    fireEvent.change(select, { target: { value: NewSupportAttachmentInputChannelEnum.EMAIL } });
  }
};

describe('ErrandAttachments', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useMetadataStore.getState().setSupportMetadata({ attachmentPurposes: [PURPOSE] });
  });

  it('shows the three newest attachments with purpose, channel, size and date, and the rest on request', async () => {
    mockedList.mockResolvedValue([
      attachment('oldest', 1),
      attachment('newest', 9, { purpose: PURPOSE }),
      attachment('middle', 5, { channel: SupportErrandAttachmentChannelEnum.EMAIL }),
      attachment('second', 7),
    ]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    const items = await screen.findAllByRole('listitem');
    expect(mockedList).toHaveBeenCalledWith(ERRAND_ID);
    expect(items.map((item) => item.querySelector('.font-bold')?.textContent)).toEqual([
      'newest.pdf',
      'second.pdf',
      'middle.pdf',
    ]);
    expect(items[0]).toHaveTextContent('(Presentation)');
    expect(items[0]).toHaveTextContent(/supporterrand:attachments\.channel\.WEB_UI · 2,4 MB · 2026-12-09/);
    expect(items[2]).toHaveTextContent('supporterrand:attachments.channel.EMAIL');
    expect(screen.getByRole('heading', { name: /supporterrand:sidebar\.attachments/ })).toHaveTextContent('4');

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:attachments\.show_all/ }));
    const table = dialog('supporterrand:attachments.all_title').getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(5);
  });

  it('filters all attachments by channel and by purpose, deprecated purposes and no purpose included', async () => {
    const OLD_PURPOSE = { id: 'old-id', name: 'OLD', displayName: 'Gammal', deprecated: true };
    useMetadataStore.getState().setSupportMetadata({ attachmentPurposes: [PURPOSE, OLD_PURPOSE] });
    mockedList.mockResolvedValue([
      attachment('presentation', 9, { purpose: PURPOSE }),
      attachment('emailed', 8, { channel: SupportErrandAttachmentChannelEnum.EMAIL, purpose: OLD_PURPOSE }),
      attachment('plain', 7),
    ]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: /supporterrand:attachments\.show_all/ }));
    const all = dialog('supporterrand:attachments.all_title');
    const shownFiles = () =>
      all
        .queryAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('.font-bold')?.textContent);
    expect(shownFiles()).toEqual(['presentation.pdf', 'emailed.pdf', 'plain.pdf']);

    const channelButton = all.getByRole('button', { name: 'supporterrand:attachments.source_label', expanded: false });
    fireEvent.click(channelButton);
    const channelMenu = within(channelButton.parentElement ?? document.body);
    expect(channelMenu.getAllByRole('menuitemcheckbox').map((box) => box.getAttribute('value'))).toEqual([
      'WEB_UI',
      'EMAIL',
      'ESERVICE',
      'MY_PAGES',
    ]);
    const channelOption = (channel: string) =>
      channelMenu.getAllByRole('menuitemcheckbox').find((box) => box.getAttribute('value') === channel) ??
      document.body;
    fireEvent.click(channelOption('EMAIL'));
    expect(shownFiles()).toEqual(['emailed.pdf']);
    fireEvent.click(channelOption('EMAIL'));

    const purposeButton = all.getByRole('button', { name: 'supporterrand:attachments.purpose', expanded: false });
    fireEvent.click(purposeButton);
    const menu = within(purposeButton.parentElement ?? document.body);
    expect(menu.getAllByRole('menuitemcheckbox').map((box) => box.getAttribute('value'))).toEqual([
      'none',
      PURPOSE.id,
      OLD_PURPOSE.id,
    ]);
    fireEvent.click(menu.getByRole('menuitemcheckbox', { name: 'supporterrand:attachments.deprecated_purpose' }));
    expect(shownFiles()).toEqual(['emailed.pdf']);
    fireEvent.click(menu.getByRole('menuitemcheckbox', { name: 'supporterrand:attachments.no_purpose' }));
    expect(shownFiles()).toEqual(['emailed.pdf', 'plain.pdf']);

    fireEvent.click(channelOption('WEB_UI'));
    expect(shownFiles()).toEqual(['plain.pdf']);
    fireEvent.click(menu.getByRole('menuitemcheckbox', { name: 'supporterrand:attachments.no_purpose' }));
    expect(all.queryByRole('table')).not.toBeInTheDocument();
    expect(all.getByText('supporterrand:attachments.no_match')).toBeInTheDocument();

    fireEvent.click(all.getByRole('button', { name: 'supporterrand:attachments.clear_filter' }));
    expect(shownFiles()).toEqual(['presentation.pdf', 'emailed.pdf', 'plain.pdf']);
  });

  it('says so when there are no attachments', async () => {
    mockedList.mockResolvedValue([]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);
    expect(await screen.findByText('supporterrand:attachments.empty')).toBeInTheDocument();
  });

  it('says so when the attachments cannot be read', async () => {
    mockedList.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('supporterrand:attachments.failed');
  });

  it('uploads several files one at a time, each with its own channel and purpose, and turns away a type not allowed', async () => {
    mockedList.mockResolvedValue([]);
    mockedUpload.mockResolvedValue('new-id');
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.upload_title' }));
    const drawing = new File(['ritning'], 'ritning.pdf', { type: 'application/pdf' });
    const photo = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' });
    pick([drawing, photo, new File(['<p>'], 'sida.html', { type: 'text/html' })]);

    const upload = dialog('supporterrand:attachments.upload_title');
    expect(upload.getByRole('alert')).toHaveTextContent('supporterrand:attachments.rejected.type');
    // Both selects are named by the same key in tests; the first is the drawing's.
    const [drawingPurpose] = upload.getAllByRole('combobox', { name: 'supporterrand:attachments.purpose_for' });
    if (!drawingPurpose) throw new Error('No purpose select');
    fireEvent.change(drawingPurpose, { target: { value: PURPOSE.id } });
    const [drawingChannel, photoChannel] = upload.getAllByRole('combobox', {
      name: 'supporterrand:attachments.channel_for',
    });
    if (!drawingChannel || !photoChannel) throw new Error('No channel selects');
    // No channel is assumed: the files cannot be uploaded until each has one.
    const uploadButton = upload.getByRole('button', { name: 'supporterrand:attachments.upload_files' });
    fireEvent.change(drawingChannel, { target: { value: NewSupportAttachmentInputChannelEnum.WEB_UI } });
    expect(uploadButton).toBeDisabled();
    fireEvent.change(photoChannel, { target: { value: NewSupportAttachmentInputChannelEnum.EMAIL } });
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    fireEvent.click(uploadButton);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(mockedUpload.mock.calls).toEqual([
      [ERRAND_ID, drawing, { channel: NewSupportAttachmentInputChannelEnum.WEB_UI, purposeId: PURPOSE.id }],
      [ERRAND_ID, photo, { channel: NewSupportAttachmentInputChannelEnum.EMAIL, purposeId: undefined }],
    ]);
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:attachments.uploaded' });
    expect(await (await sidebarList()).findByText('ritning.pdf')).toBeInTheDocument();
  });

  it('keeps a file that failed to upload in the dialog, for another try', async () => {
    mockedList.mockResolvedValue([]);
    mockedUpload.mockResolvedValueOnce('new-id').mockRejectedValueOnce(httpError(502));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.upload_title' }));
    pick([
      new File(['a'], 'gick.pdf', { type: 'application/pdf' }),
      new File(['b'], 'fel.pdf', { type: 'application/pdf' }),
    ]);
    chooseChannels(dialog('supporterrand:attachments.upload_title'));
    fireEvent.click(
      dialog('supporterrand:attachments.upload_title').getByRole('button', {
        name: 'supporterrand:attachments.upload_files',
      })
    );

    const upload = dialog('supporterrand:attachments.upload_title');
    expect(await upload.findByText('supporterrand:attachments.not_uploaded')).toBeInTheDocument();
    expect(upload.queryByText('gick.pdf')).not.toBeInTheDocument();
    expect(upload.getByText('fel.pdf')).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:attachments.upload_failed' });
  });

  it('turns away an empty file before anything is sent', async () => {
    mockedList.mockResolvedValue([]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.upload_title' }));
    pick([new File([], 'tom.pdf', { type: 'application/pdf' })]);

    const upload = dialog('supporterrand:attachments.upload_title');
    expect(upload.getByRole('alert')).toHaveTextContent('supporterrand:attachments.rejected.empty');
    expect(upload.getByRole('button', { name: 'supporterrand:attachments.upload_files' })).toBeDisabled();
  });

  it('changes the purpose of an attachment', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    mockedPurpose.mockResolvedValue(attachment('ritning', 9, { purpose: PURPOSE }));
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.more_choices' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'supporterrand:attachments.edit' }));
    const edit = dialog('supporterrand:attachments.edit');
    expect(edit.getByRole('button', { name: 'supporterrand:attachments.save' })).toBeDisabled();
    fireEvent.change(edit.getByRole('combobox'), { target: { value: PURPOSE.id } });
    fireEvent.click(edit.getByRole('button', { name: 'supporterrand:attachments.save' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:attachments.edit' })).not.toBeInTheDocument();
    });
    expect(mockedPurpose).toHaveBeenCalledWith(ERRAND_ID, 'ritning', PURPOSE.id);
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:attachments.purpose_saved' });
  });

  it('removes an attachment once the handler confirms', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    mockedDelete.mockResolvedValue();
    const onRemoved = vi.fn();
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} onRemoved={onRemoved} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.remove_named' }));
    expect(mockedDelete).not.toHaveBeenCalled();
    mockedList.mockResolvedValue([]);
    fireEvent.click(
      dialog('supporterrand:attachments.remove_title').getByRole('button', { name: 'supporterrand:attachments.remove' })
    );

    expect(await screen.findByText('supporterrand:attachments.empty')).toBeInTheDocument();
    expect(mockedDelete).toHaveBeenCalledWith(ERRAND_ID, 'ritning');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // So a to-do that had the file no longer shows it.
    expect(onRemoved).toHaveBeenCalledTimes(1);
  });

  it('explains that an attachment in use cannot be removed, and keeps the dialog open', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    mockedDelete.mockRejectedValue(httpError(409));
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.remove_named' }));
    fireEvent.click(
      dialog('supporterrand:attachments.remove_title').getByRole('button', { name: 'supporterrand:attachments.remove' })
    );

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:attachments.remove_in_use' });
    });
    expect(screen.getByRole('dialog', { name: 'supporterrand:attachments.remove_title' })).toBeInTheDocument();
  });

  it('says to take a file off its note first when the note holds it', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    mockedDelete.mockRejectedValue(httpError(409));
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} holders={{ noteFileIds: ['ritning'] }} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.remove_named' }));
    fireEvent.click(
      dialog('supporterrand:attachments.remove_title').getByRole('button', { name: 'supporterrand:attachments.remove' })
    );

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:attachments.remove_note' });
    });
  });

  it('explains that a file sent from the errand in a message cannot be removed, without asking SupportManagement', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} holders={{ messageFiles: [{ id: 'ritning' }] }} />);

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.remove_named' }));
    fireEvent.click(
      dialog('supporterrand:attachments.remove_title').getByRole('button', { name: 'supporterrand:attachments.remove' })
    );

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:attachments.remove_message' });
    });
    expect(mockedDelete).not.toHaveBeenCalled();
  });

  it("explains a failed removal of a copy of a message's file, known by its name", async () => {
    const copy = attachment('kopia', 9);
    mockedList.mockResolvedValue([copy]);
    mockedDelete.mockRejectedValue(httpError(500));
    render(
      <ErrandAttachments
        errandId={ERRAND_ID}
        locked={false}
        holders={{ messageFiles: [{ id: 'meddelandefil', fileName: copy.fileName }] }}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.remove_named' }));
    fireEvent.click(
      dialog('supporterrand:attachments.remove_title').getByRole('button', { name: 'supporterrand:attachments.remove' })
    );

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:attachments.remove_message' });
    });
    expect(mockedDelete).toHaveBeenCalledWith(ERRAND_ID, 'kopia');
  });

  it('lets a closed errand’s attachments be downloaded, not uploaded, changed or removed', async () => {
    mockedList.mockResolvedValue([attachment('ritning', 9)]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked />);

    expect(await (await sidebarList()).findByText('ritning.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:attachments.upload_title' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:attachments.remove_named' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:attachments.more_choices' }));
    expect(await screen.findByRole('menuitem', { name: 'supporterrand:attachments.download' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'supporterrand:attachments.edit' })).not.toBeInTheDocument();
  });

  it('has no attachments and offers no upload on a new errand', async () => {
    render(<ErrandAttachments locked={false} />);
    await act(() => Promise.resolve());

    expect(mockedList).not.toHaveBeenCalled();
    expect(screen.getByText('supporterrand:attachments.empty')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:attachments.upload_title' })).not.toBeInTheDocument();
  });

  it('keeps "Visa alla bilagor" open while an upload started from it is running', async () => {
    mockedList.mockResolvedValue([attachment('only', 1)]);
    mockedUpload.mockReturnValue(new Promise(() => undefined));
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);
    await sidebarList();

    fireEvent.click(screen.getByRole('button', { name: /supporterrand:attachments\.show_all/ }));
    fireEvent.click(
      dialog('supporterrand:attachments.all_title').getByRole('button', { name: 'supporterrand:attachments.upload' })
    );
    pick([new File(['ritning'], 'ritning.pdf', { type: 'application/pdf' })]);
    chooseChannels(dialog('supporterrand:attachments.upload_title'));
    fireEvent.click(
      dialog('supporterrand:attachments.upload_title').getByRole('button', {
        name: 'supporterrand:attachments.upload_files',
      })
    );
    // The outer dialog is hidden from the accessibility tree while the upload sits on top of it.
    const all = within(screen.getByRole('dialog', { name: 'supporterrand:attachments.all_title', hidden: true }));
    const [closeAll] = all.getAllByRole('button', { name: /^Stäng/, hidden: true });
    if (!closeAll) throw new Error('No close button');
    fireEvent.click(closeAll);

    expect(
      screen.getByRole('dialog', { name: 'supporterrand:attachments.all_title', hidden: true })
    ).toBeInTheDocument();
    expect(dialog('supporterrand:attachments.upload_title').getByText('ritning.pdf')).toBeInTheDocument();
  });

  it('keeps the drop zone lit while the file is over its own icon or text', async () => {
    mockedList.mockResolvedValue([]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.upload_title' }));

    const zone = screen.getByText('supporterrand:attachments.drop_title').closest('label');
    if (!zone) throw new Error('No drop zone');
    // jsdom has no DragEvent, so the element the pointer moved onto is set by hand.
    const leaveOnto = (target: Element) => {
      const leave = createEvent.dragLeave(zone);
      Object.defineProperty(leave, 'relatedTarget', { value: target });
      fireEvent(zone, leave);
    };
    fireEvent.dragOver(zone);
    leaveOnto(screen.getByText('supporterrand:attachments.drop_title'));
    expect(zone).toHaveAttribute('data-dragging', 'true');
    leaveOnto(document.body);
    expect(zone).toHaveAttribute('data-dragging', 'false');
  });

  it('offers every file in the picker and takes an Outlook message the system knows no type for', async () => {
    mockedList.mockResolvedValue([]);
    render(<ErrandAttachments errandId={ERRAND_ID} locked={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:attachments.upload_title' }));

    expect(document.querySelector('input[type=file]')).not.toHaveAttribute('accept');
    pick([new File(['mail'], 'kundmejl.msg', { type: '' })]);
    const upload = dialog('supporterrand:attachments.upload_title');
    expect(upload.getByText('kundmejl.msg')).toBeInTheDocument();
    expect(upload.queryByRole('alert')).not.toBeInTheDocument();
  });
});
