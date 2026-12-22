import { SupportTodo } from '@data-contracts/backend/data-contracts';
import { getMyTodos } from '@services/supportmanagement/my-todos-service';
import {
  deleteSupportMeasure,
  getSupportMeasures,
  updateSupportMeasure,
} from '@services/supportmanagement/support-measure-service';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MyTodos from './my-todos.component';

const mocks = vi.hoisted(() => ({ router: { push: vi.fn() }, toast: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('@services/supportmanagement/my-todos-service', () => ({ getMyTodos: vi.fn() }));
vi.mock('@services/supportmanagement/support-measure-service', () => ({
  updateSupportMeasure: vi.fn(),
  deleteSupportMeasure: vi.fn(),
  getSupportMeasures: vi.fn(),
  uploadSupportMeasureAttachment: vi.fn(),
  removeSupportMeasureAttachment: vi.fn(),
}));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: () => Promise.resolve([]) }));
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => mocks.toast,
}));

const mockedTodos = vi.mocked(getMyTodos);
const mockedUpdate = vi.mocked(updateSupportMeasure);

const ERRAND_ID = '3f0e57b2-2876-4cb8-aa71-537b5805be27';
const day = (offset: number) => dayjs().add(offset, 'day').startOf('day').format();

const todo = (title: string, dueAt?: string): SupportTodo => ({
  measure: { id: `${title}-id`, type: 'INTERNAL', status: 'ACTIVE', title, ...(dueAt && { dueAt }) },
  errandId: ERRAND_ID,
  errandNumber: 'KC-2020-000001',
  errandVersion: 4,
});

const choose = async (choice: 'edit' | 'remove') => {
  fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:todos.more_choices' }));
  fireEvent.click(screen.getByRole('menuitem', { name: `supporterrand:todos.${choice}` }));
  return within(await screen.findByRole('dialog', { name: `supporterrand:todos.${choice}_title` }));
};

const group = (name: string) => within(screen.getByRole('list', { name: `dashboard:todos.groups.${name}` }));

describe('MyTodos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedTodos.mockResolvedValue([
      todo('Ring kunden', day(0)),
      todo('Skicka ritning', day(-2)),
      todo('Boka möte', day(1)),
      todo('Läs igenom', undefined),
    ]);
    mockedUpdate.mockResolvedValue({ measure: {}, errandVersion: 5 });
  });

  it('groups my to-dos as Idag, overdue first, Imorgon and Senare, each with its errand', async () => {
    render(<MyTodos />);

    const today = await waitFor(() => group('today'));
    const items = today.getAllByRole('listitem');
    expect(items.map((item) => within(item).getByRole('checkbox').closest('label')?.textContent)).toEqual([
      'Skicka ritning',
      'Ring kunden',
    ]);
    expect(items[0]).toHaveTextContent('dashboard:todos.overdue · dashboard:todos.errand KC-2020-000001');
    expect(items[1]).not.toHaveTextContent('dashboard:todos.overdue');
    expect(items[1]).not.toHaveTextContent('supporterrand:todos.due');
    expect(today.getAllByRole('link', { name: 'KC-2020-000001' })[0]).toHaveAttribute('href', '/arende/KC-2020-000001');
    expect(group('tomorrow').getByText('Boka möte')).toBeInTheDocument();
    expect(group('later').getByText('Läs igenom')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'dashboard:todos.show_all' })).not.toBeInTheDocument();
  });

  it('shows three to-dos a group until all of them are asked for', async () => {
    mockedTodos.mockResolvedValue(['Ett', 'Två', 'Tre', 'Fyra', 'Fem'].map((title) => todo(title, day(0))));
    render(<MyTodos />);

    const today = await waitFor(() => group('today'));
    expect(today.getAllByRole('listitem')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'dashboard:todos.show_all' }));

    expect(today.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'dashboard:todos.show_all' })).not.toBeInTheDocument();
  });

  it('says so for a group without to-dos', async () => {
    mockedTodos.mockResolvedValue([todo('Ring kunden', day(0))]);
    render(<MyTodos />);

    expect(await screen.findByText('dashboard:todos.empty.tomorrow')).toBeInTheDocument();
    expect(screen.getByText('dashboard:todos.empty.later')).toBeInTheDocument();
  });

  it('says so when the to-dos cannot be read', async () => {
    mockedTodos.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<MyTodos />);

    expect(await screen.findByText('dashboard:todos.failed')).toBeInTheDocument();
  });

  it("completes a to-do against its errand's version, and reads the list again", async () => {
    render(<MyTodos />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ring kunden' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledWith(ERRAND_ID, 4, 'Ring kunden-id', { status: 'COMPLETED' });
    });
    await waitFor(() => {
      expect(mockedTodos).toHaveBeenCalledTimes(2);
    });
    expect(mocks.toast).toHaveBeenCalledWith({ status: 'success', message: 'dashboard:todos.completed' });
  });

  it("writes the errand's next to-do against the version the last write left, before the list is read again", async () => {
    render(<MyTodos />);
    await screen.findByRole('checkbox', { name: 'Ring kunden' });
    mockedTodos.mockReturnValue(new Promise(() => undefined));

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ring kunden' }));
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Boka möte' })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Boka möte' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenLastCalledWith(ERRAND_ID, 5, 'Boka möte-id', { status: 'COMPLETED' });
    });
  });

  it('says the errand changed when it did, and reads the list again', async () => {
    mockedUpdate.mockRejectedValue(
      new AxiosError('Precondition failed', '412', undefined, undefined, {
        status: 412,
        statusText: 'Precondition Failed',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      })
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<MyTodos />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ring kunden' }));

    await waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({ status: 'error', message: 'dashboard:todos.changed_meanwhile' });
    });
    await waitFor(() => {
      expect(mockedTodos).toHaveBeenCalledTimes(2);
    });
  });

  it('opens the errand from the menu', async () => {
    mockedTodos.mockResolvedValue([todo('Ring kunden', day(0))]);
    render(<MyTodos />);
    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:todos.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:todos.open_errand' }));

    expect(mocks.router.push).toHaveBeenCalledWith('/arende/KC-2020-000001');
  });

  it("edits a to-do as read from its errand, files included, against the errand's version", async () => {
    mockedTodos.mockResolvedValue([todo('Ring kunden', day(0))]);
    vi.mocked(getSupportMeasures).mockResolvedValue([
      { ...todo('Ring kunden', day(0)).measure, attachments: [{ id: 'file', fileName: 'karta.pdf' }] },
    ]);
    render(<MyTodos />);
    const dialog = await choose('edit');

    expect(dialog.getByText('karta.pdf')).toBeInTheDocument();
    fireEvent.change(dialog.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Ring kunden igen' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledWith(ERRAND_ID, 4, 'Ring kunden-id', { title: 'Ring kunden igen' });
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:todos.edit_title' })).not.toBeInTheDocument();
    });
    expect(mocks.toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:todos.saved' });
    expect(mockedTodos).toHaveBeenCalledTimes(2);
  });

  it('keeps the dialog open when the change fails', async () => {
    mockedTodos.mockResolvedValue([todo('Ring kunden', day(0))]);
    vi.mocked(getSupportMeasures).mockResolvedValue([]);
    mockedUpdate.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<MyTodos />);
    const dialog = await choose('edit');

    fireEvent.change(dialog.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Ring kunden igen' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:todos.failed' });
    });
    expect(screen.getByRole('dialog', { name: 'supporterrand:todos.edit_title' })).toBeInTheDocument();
  });

  it("removes a to-do against its errand's version, and reads the list again", async () => {
    mockedTodos.mockResolvedValue([todo('Ring kunden', day(0))]);
    vi.mocked(deleteSupportMeasure).mockResolvedValue(5);
    render(<MyTodos />);
    const dialog = await choose('remove');

    fireEvent.click(dialog.getByRole('button', { name: 'supporterrand:todos.remove' }));

    await waitFor(() => {
      expect(deleteSupportMeasure).toHaveBeenCalledWith(ERRAND_ID, 4, 'Ring kunden-id');
    });
    await waitFor(() => {
      expect(mockedTodos).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:todos.remove_title' })).not.toBeInTheDocument();
    });
  });
});
