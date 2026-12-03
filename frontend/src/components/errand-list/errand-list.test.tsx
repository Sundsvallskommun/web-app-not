import { SupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { getSupportErrands } from '@services/supportmanagement/errand-list-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useMetadataStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandList from './errand-list.component';

const mocks = vi.hoisted(() => ({ query: '', router: { push: vi.fn(), replace: vi.fn() } }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/arenden',
  useRouter: () => mocks.router,
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('@services/supportmanagement/errand-list-service', () => ({ getSupportErrands: vi.fn() }));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));

const mockedGet = vi.mocked(getSupportErrands);
const mockedGetAdmins = vi.mocked(getAdmins);
const statuses = ['NEW', 'ONGOING'];
const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  errandNumber: 'NOT-26115412',
  status: 'NEW',
  priority: SupportErrandPriorityEnum.HIGH,
  assignedUserId: 'abc01abc',
  labels: [
    { classification: 'ROOT', displayName: 'Rot' },
    { classification: 'CATEGORY', displayName: 'Etablering' },
  ],
};
const signIn = (canEditSupportManagement: boolean) => {
  useUserStore.setState({ user: { ...emptyUser, permissions: { canEditSupportManagement } } });
};
const renderList = () => render(<ErrandList title="Alla" statuses={statuses} />);
const lastQuery = () => new URLSearchParams(String(mocks.router.replace.mock.lastCall?.[0]).split('?')[1]);

describe('ErrandList', () => {
  beforeEach(() => {
    mocks.query = '';
    mocks.router.push.mockReset();
    mocks.router.replace.mockReset();
    mockedGet.mockReset().mockResolvedValue({ content: [errand], totalElements: 61, totalPages: 3 });
    mockedGetAdmins.mockReset().mockResolvedValue([{ name: 'abc01abc', displayName: 'Adminsson Admin' }]);
    signIn(true);
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW', displayName: 'Inkommet' }] });
  });

  it('shows the latest errands first, with a link to each', async () => {
    renderList();

    expect(screen.getByLabelText('errands:loading')).toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: 'NOT-26115412' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Etablering' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'errands:open_errand' })).toHaveAttribute('href', '/arende/NOT-26115412');
    expect(screen.getByText('errands:shown')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith({ status: statuses, page: 0, size: 12, sort: 'touched,desc' });
  });

  it('shows the status and priority by name', async () => {
    renderList();
    expect(await screen.findByRole('cell', { name: 'Inkommet' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'supporterrand:priority.HIGH' })).toBeInTheDocument();
  });

  it('shows the name of the handler', async () => {
    renderList();
    expect(await screen.findByRole('cell', { name: 'Adminsson Admin' })).toBeInTheDocument();
  });

  it('shows no username while the names are fetched', async () => {
    mockedGetAdmins.mockReturnValue(new Promise(() => undefined));
    renderList();
    expect(await screen.findByRole('cell', { name: 'NOT-26115412' })).toBeInTheDocument();
    expect(screen.queryByText('abc01abc')).not.toBeInTheDocument();
  });

  it('shows the username when the handler is not among the admins', async () => {
    mockedGetAdmins.mockResolvedValue([{ name: 'xyz01xyz', displayName: 'Annan Admin' }]);
    renderList();
    expect(await screen.findByRole('cell', { name: 'abc01abc' })).toBeInTheDocument();
  });

  it('shows the username when the names could not be fetched', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedGetAdmins.mockRejectedValue(new Error('down'));
    renderList();
    expect(await screen.findByRole('cell', { name: 'abc01abc' })).toBeInTheDocument();
  });

  it('does not ask for the names without permission', async () => {
    signIn(false);
    renderList();
    expect(await screen.findByRole('cell', { name: 'abc01abc' })).toBeInTheDocument();
    expect(mockedGetAdmins).not.toHaveBeenCalled();
  });

  it('opens the errand when its row is clicked', async () => {
    renderList();
    fireEvent.click(await screen.findByRole('cell', { name: 'NOT-26115412' }));
    expect(mocks.router.push).toHaveBeenCalledWith('/arende/NOT-26115412');
  });

  it('sorts by a column from the first page, and turns the direction of the active one', async () => {
    mocks.query = 'page=2&size=30&sort=status,asc';
    renderList();

    const header = await screen.findByRole('columnheader', { name: 'errands:column.status' });
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(within(header).getByRole('button'));
    expect(Object.fromEntries(lastQuery())).toEqual({ page: '1', size: '30', sort: 'status,desc' });

    fireEvent.click(screen.getByRole('button', { name: 'errands:column.channel' }));
    expect(lastQuery().get('sort')).toBe('channel,asc');
    fireEvent.click(screen.getByRole('button', { name: 'errands:column.assignee' }));
    expect(lastQuery().get('sort')).toBe('assignedUserId,asc');
    expect(screen.queryByRole('button', { name: 'errands:column.errand_type' })).not.toBeInTheDocument();
  });

  it('changes page, and starts over when the page size changes', async () => {
    mocks.query = 'page=2';
    renderList();

    expect(await screen.findByRole('table')).not.toContainElement(screen.getByLabelText('errands:rows_per_page'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sida 3 av 3.' }));
    expect(lastQuery().get('page')).toBe('3');

    fireEvent.change(screen.getByLabelText('errands:rows_per_page'), { target: { value: '50' } });
    expect(Object.fromEntries(lastQuery())).toMatchObject({ page: '1', size: '50' });
  });

  it('goes to the last page when asked for one beyond it', async () => {
    mocks.query = 'page=9';
    mockedGet.mockResolvedValue({ content: [], totalElements: 61, totalPages: 3 });
    renderList();

    await vi.waitFor(() => {
      expect(lastQuery().get('page')).toBe('3');
    });
    expect(screen.queryByText('errands:empty')).not.toBeInTheDocument();
  });

  it('says when there are no errands', async () => {
    mockedGet.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 });
    renderList();
    expect(await screen.findByText('errands:empty')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says when the errands could not be fetched', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedGet.mockRejectedValue(new Error('down'));
    renderList();
    expect(await screen.findByText('errands:error')).toBeInTheDocument();
    expect(screen.queryByText('errands:empty')).not.toBeInTheDocument();
  });
});
