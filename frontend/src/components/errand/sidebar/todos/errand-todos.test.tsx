import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import {
  createSupportMeasure,
  deleteSupportMeasure,
  getSupportMeasures,
  updateSupportMeasure,
  uploadSupportMeasureAttachment,
} from '@services/supportmanagement/support-measure-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  mockColleagueAdDisplayName,
  mockColleagueAdUsername,
  mockOwnAdDisplayName,
  mockOwnAdUsername,
} from '@utils/test/mock-data';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandTodos from './errand-todos.component';

vi.mock('@services/supportmanagement/support-measure-service', () => ({
  getSupportMeasures: vi.fn(),
  createSupportMeasure: vi.fn(),
  updateSupportMeasure: vi.fn(),
  deleteSupportMeasure: vi.fn(),
  uploadSupportMeasureAttachment: vi.fn(),
  removeSupportMeasureAttachment: vi.fn(),
}));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedCreate = vi.mocked(createSupportMeasure);
const mockedUpdate = vi.mocked(updateSupportMeasure);
const mockedDelete = vi.mocked(deleteSupportMeasure);
const mockedUpload = vi.mocked(uploadSupportMeasureAttachment);
const mockedList = vi.mocked(getSupportMeasures);

const ERRAND_ID = 'errand-id';
const call = {
  id: 'call',
  type: 'INTERNAL',
  title: 'Ring tillbaka',
  status: 'ACTIVE',
  responsibleUser: mockColleagueAdUsername,
};
const errand: EnrichedSupportErrand = {
  id: ERRAND_ID,
  version: 3,
  status: 'ONGOING',
  assignedUserId: mockOwnAdUsername,
  measures: [call, { id: 'customer', type: 'EXTERNAL', title: 'Skicka ritning' }],
};

const conflict = () =>
  new AxiosError('conflict', '412', undefined, undefined, {
    status: 412,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });

/** The section as the errand page shows it: for the errand open in the store, which a write updates. */
const Shown = () => <ErrandTodos errand={useErrandStore((store) => store.errand)} />;

const showErrand = (shown: EnrichedSupportErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  render(<Shown />);
};

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));

describe('ErrandTodos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useErrandStore.getState().reset();
    vi.mocked(getAdmins).mockResolvedValue([
      { name: mockOwnAdUsername, displayName: mockOwnAdDisplayName },
      { name: mockColleagueAdUsername, displayName: mockColleagueAdDisplayName },
    ]);
    useUserStore.setState({
      user: { ...emptyUser, username: mockOwnAdUsername, permissions: { canEditSupportManagement: true } },
    });
  });

  it("lists the errand's to-dos, not its actions for the customer, with who is to do them", async () => {
    showErrand();

    const list = within(screen.getByRole('list', { name: 'supporterrand:sidebar.todos' }));
    expect(list.getByRole('checkbox', { name: 'Ring tillbaka' })).not.toBeChecked();
    expect(list.queryByText('Skicka ritning')).not.toBeInTheDocument();
    expect(await list.findByText(mockColleagueAdDisplayName)).toBeInTheDocument();
  });

  it('ticks a to-do off against the errand version and keeps the version that comes back', async () => {
    mockedUpdate.mockResolvedValue({ measure: { ...call, status: 'COMPLETED' }, errandVersion: 4 });
    showErrand();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ring tillbaka' }));

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Ring tillbaka' })).toBeChecked();
    });
    expect(mockedUpdate).toHaveBeenCalledWith(ERRAND_ID, 3, 'call', { status: 'COMPLETED' });
    expect(useErrandStore.getState().errand?.version).toBe(4);
  });

  it('lets a to-do be ticked again only once the last tick is saved', async () => {
    let saved: (value: Awaited<ReturnType<typeof updateSupportMeasure>>) => void = () => undefined;
    mockedUpdate.mockReturnValue(
      new Promise((resolve) => {
        saved = resolve;
      })
    );
    showErrand();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ring tillbaka' }));

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Ring tillbaka' })).toBeDisabled();
    });
    saved({ measure: { ...call, status: 'COMPLETED' }, errandVersion: 4 });
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Ring tillbaka' })).toBeEnabled();
    });
  });

  it('marks the errand stale when someone else has changed it', async () => {
    mockedUpdate.mockRejectedValue(conflict());
    showErrand();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ring tillbaka' }));

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(true);
    });
  });

  it("adds a to-do with the errand's handler as responsible, then its files, and reads the to-dos again", async () => {
    const added = {
      id: 'new',
      type: 'INTERNAL',
      title: 'Boka möte',
      status: 'ACTIVE',
      responsibleUser: mockOwnAdUsername,
    };
    mockedCreate.mockResolvedValue({ measure: added, errandVersion: 4 });
    mockedUpload.mockResolvedValue(5);
    mockedList.mockResolvedValue([...(errand.measures ?? []), added]);
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.add_title' }));
    const modal = dialog('supporterrand:todos.add_title');
    await waitFor(() => {
      expect(modal.getByRole('combobox', { name: 'supporterrand:todos.responsible' })).toHaveValue(mockOwnAdUsername);
    });
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Boka möte' },
    });
    const file = new File(['%PDF'], 'Underlag.pdf', { type: 'application/pdf' });
    const input = document.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('No file input');
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:todos.add' }));

    expect(await screen.findByRole('checkbox', { name: 'Boka möte' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryAllByRole('dialog', { name: 'supporterrand:todos.add_title' })).toHaveLength(0);
    });
    expect(mockedCreate).toHaveBeenCalledWith(ERRAND_ID, 3, {
      type: 'INTERNAL',
      title: 'Boka möte',
      responsibleUser: mockOwnAdUsername,
    });
    expect(mockedUpload).toHaveBeenCalledWith(ERRAND_ID, 4, 'new', file);
    expect(useErrandStore.getState().errand?.version).toBe(5);
    expect(screen.getByRole('checkbox', { name: 'Boka möte' })).toBeInTheDocument();
  });

  it('marks the errand stale, without saying it was added, when a file meets a change by someone else', async () => {
    mockedCreate.mockResolvedValue({ measure: { ...call, id: 'new', title: 'Boka möte' }, errandVersion: 4 });
    mockedUpload.mockRejectedValue(conflict());
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.add_title' }));
    const modal = dialog('supporterrand:todos.add_title');
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Boka möte' },
    });
    const input = document.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('No file input');
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'Underlag.pdf', { type: 'application/pdf' })] } });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:todos.add' }));

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(true);
    });
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ message: 'supporterrand:todos.added' }));
  });

  it('saves nothing when an edit changes nothing, so it cannot put back an older copy of the to-do', async () => {
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:todos.edit' }));
    fireEvent.click(dialog('supporterrand:todos.edit_title').getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(screen.queryAllByRole('dialog', { name: 'supporterrand:todos.edit_title' })).toHaveLength(0);
    });
    expect(mockedUpdate).not.toHaveBeenCalled();
    expect(useErrandStore.getState().errand?.version).toBe(3);
  });

  it('asks for a title', async () => {
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.add_title' }));
    fireEvent.click(dialog('supporterrand:todos.add_title').getByRole('button', { name: 'supporterrand:todos.add' }));

    expect(await screen.findByText('supporterrand:todos.title_required')).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('removes a to-do once the handler confirms', async () => {
    mockedDelete.mockResolvedValue(4);
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:todos.remove' }));
    fireEvent.click(
      dialog('supporterrand:todos.remove_title').getByRole('button', { name: 'supporterrand:todos.remove' })
    );

    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Ring tillbaka' })).not.toBeInTheDocument();
    });
    expect(mockedDelete).toHaveBeenCalledWith(ERRAND_ID, 3, 'call');
  });

  it('shows the to-dos of a closed errand without letting them change', () => {
    showErrand({ ...errand, status: 'SOLVED' });

    expect(screen.getByRole('checkbox', { name: 'Ring tillbaka' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'supporterrand:todos.add_title' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:todos.more_choices' })).not.toBeInTheDocument();
  });
});
