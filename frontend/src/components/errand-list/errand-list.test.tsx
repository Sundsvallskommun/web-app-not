import { SupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { getSupportErrands } from '@services/supportmanagement/errand-list-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useMetadataStore, useUiStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  mockAdDisplayName,
  mockAdUsername,
  mockSecondaryAdDisplayName,
  mockSecondaryAdUsername,
} from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_FILTERS } from './errand-filters';
import ErrandList from './errand-list.component';

const mocks = vi.hoisted(() => ({ query: '', router: { push: vi.fn() } }));

vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('@services/supportmanagement/errand-list-service', () => ({ getSupportErrands: vi.fn() }));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));

const mockedGet = vi.mocked(getSupportErrands);
const mockedGetAdmins = vi.mocked(getAdmins);
const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  errandNumber: 'NOT-26115412',
  status: 'NEW',
  priority: SupportErrandPriorityEnum.HIGH,
  assignedUserId: mockAdUsername,
  labels: [
    { classification: 'ROOT', displayName: 'Rot' },
    { classification: 'CATEGORY', displayName: 'Etablering' },
  ],
};
const signIn = (canEditSupportManagement: boolean) => {
  useUserStore.setState({ user: { ...emptyUser, permissions: { canEditSupportManagement } } });
};
const renderList = () => render(<ErrandList />);
const openSearch = () => {
  fireEvent.click(screen.getByRole('button', { name: 'errands:search.label' }));
  return screen.getByRole('textbox', { name: 'errands:search.label' });
};
const openFilter = (name: string) => {
  const button = screen.getByRole('button', { name, expanded: false });
  fireEvent.click(button);
  return within(button.parentElement ?? document.body);
};
const replaceState = vi.spyOn(globalThis.history, 'replaceState');
const lastQuery = () => new URLSearchParams(String(replaceState.mock.lastCall?.[2]));

describe('ErrandList', () => {
  beforeEach(() => {
    mocks.query = '';
    mocks.router.push.mockReset();
    replaceState.mockReset();
    mockedGet.mockReset().mockResolvedValue({ content: [errand], totalElements: 61, totalPages: 3 });
    mockedGetAdmins.mockReset().mockResolvedValue([{ name: mockAdUsername, displayName: mockAdDisplayName }]);
    signIn(true);
    useUiStore.setState({ errandSearch: '' });
    useMetadataStore.getState().setSupportMetadata({
      statuses: [{ name: 'NEW', displayName: 'Inkommet' }],
      labels: {
        labelStructure: [
          {
            classification: 'ROOT',
            resourceName: 'ROOT',
            labels: [
              { classification: 'CATEGORY', resourceName: 'B', resourcePath: 'ROOT/B', displayName: 'Service' },
              { classification: 'CATEGORY', resourceName: 'A', resourcePath: 'ROOT/A', displayName: 'Etablering' },
            ],
          },
        ],
      },
    });
  });

  it('lists the view chosen in the side nav, with its own filter hidden and kept', async () => {
    mocks.query = 'vy=oppna&status=NEW&priority=HIGH';
    renderList();
    expect(screen.getByRole('heading', { level: 1, name: 'layout:side_nav.ongoing_errands' })).toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { ...NO_FILTERS, status: ['ONGOING', 'PENDING'], priority: ['HIGH'] } })
    );
    expect(screen.queryByRole('button', { name: 'errands:column.status', expanded: false })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'errands:filter.remove' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'errands:filter.clear' }));
    expect(Object.fromEntries(lastQuery())).toMatchObject({ vy: 'oppna', status: 'NEW' });
    expect(lastQuery().has('priority')).toBe(false);
    expect(useUiStore.getState().errandListQuery).toContain('vy=oppna');
  });

  it('lists the errands assigned to me, once it knows who I am', async () => {
    mocks.query = `vy=mina&assignee=${mockSecondaryAdUsername}`;
    useUserStore.setState({ user: { ...emptyUser, username: '', permissions: { canEditSupportManagement: true } } });
    const { rerender } = renderList();
    expect(mockedGet).not.toHaveBeenCalled();

    useUserStore.setState({
      user: { ...emptyUser, username: mockAdUsername, permissions: { canEditSupportManagement: true } },
    });
    rerender(<ErrandList />);
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { ...NO_FILTERS, assignee: [mockAdUsername] } })
    );
    expect(screen.getByRole('heading', { level: 1, name: 'layout:side_nav.my_errands' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'errands:column.assignee', expanded: false })).not.toBeInTheDocument();
  });

  it('shows the latest errands first, with a link to each', async () => {
    renderList();

    expect(screen.getByLabelText('errands:loading')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'layout:side_nav.all_errands' })).toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: 'NOT-26115412' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Etablering' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'errands:open_errand' })).toHaveAttribute('href', '/arende/NOT-26115412');
    expect(screen.getByText('errands:shown')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith({
      filters: NO_FILTERS,
      query: undefined,
      page: 0,
      size: 12,
      sort: 'touched,desc',
    });
  });

  it('shows the status and priority by name', async () => {
    renderList();
    expect(await screen.findByRole('cell', { name: 'Inkommet' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'supporterrand:priority.HIGH' })).toBeInTheDocument();
  });

  it('shows the name of the handler', async () => {
    renderList();
    expect(await screen.findByRole('cell', { name: mockAdDisplayName })).toBeInTheDocument();
  });

  it('shows no username while the names are fetched', async () => {
    mockedGetAdmins.mockReturnValue(new Promise(() => undefined));
    renderList();
    expect(await screen.findByRole('cell', { name: 'NOT-26115412' })).toBeInTheDocument();
    expect(screen.queryByText(mockAdUsername)).not.toBeInTheDocument();
  });

  it('shows the username when the handler is not among the admins', async () => {
    mockedGetAdmins.mockResolvedValue([{ name: mockSecondaryAdUsername, displayName: mockSecondaryAdDisplayName }]);
    renderList();
    expect(await screen.findByRole('cell', { name: mockAdUsername })).toBeInTheDocument();
  });

  it('shows the username when the names could not be fetched', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedGetAdmins.mockRejectedValue(new Error('down'));
    renderList();
    expect(await screen.findByRole('cell', { name: mockAdUsername })).toBeInTheDocument();
  });

  it('does not ask for the names without permission', async () => {
    signIn(false);
    renderList();
    expect(await screen.findByRole('cell', { name: mockAdUsername })).toBeInTheDocument();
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

    const table = within(screen.getByRole('table'));
    fireEvent.click(table.getByRole('button', { name: 'errands:column.channel' }));
    expect(lastQuery().get('sort')).toBe('channel,asc');
    fireEvent.click(table.getByRole('button', { name: 'errands:column.assignee' }));
    expect(lastQuery().get('sort')).toBe('assignedUserId,asc');
    expect(table.queryByRole('button', { name: 'errands:column.errand_type' })).not.toBeInTheDocument();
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

  it('searches on Enter, from the first page', async () => {
    mocks.query = 'page=3';
    renderList();
    const field = openSearch();
    expect(field).toHaveFocus();

    fireEvent.change(field, { target: { value: ' etablering ' } });
    expect(mockedGet).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(field, { key: 'Enter' });

    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'etablering' }));
    expect(lastQuery().get('page')).toBe('1');
    expect(lastQuery().has('query')).toBe(false);
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('searches with the button and shows everything again when cleared', async () => {
    renderList();
    fireEvent.change(openSearch(), { target: { value: 'etablering' } });
    fireEvent.click(screen.getByRole('button', { name: 'errands:search.button' }));
    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'etablering' }));

    fireEvent.click(screen.getByRole('button', { name: 'errands:search.reset' }));
    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ query: undefined }));
    expect(screen.queryByRole('textbox', { name: 'errands:search.label' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'errands:search.label' })).toHaveFocus();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('closes the search field when left empty or on Escape', async () => {
    renderList();
    fireEvent.blur(openSearch());
    expect(screen.queryByRole('textbox', { name: 'errands:search.label' })).not.toBeInTheDocument();

    fireEvent.keyDown(openSearch(), { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'errands:search.label' })).not.toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('keeps the search when coming back, and says when nothing matches', async () => {
    useUiStore.setState({ errandSearch: 'etablering' });
    mockedGet.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 });
    renderList();
    expect(screen.getByRole('textbox', { name: 'errands:search.label' })).toHaveValue('etablering');
    expect(await screen.findByText('errands:no_match')).toBeInTheDocument();
  });

  it('filters from the first page, keeping the other filters', async () => {
    mocks.query = 'page=3&size=30&priority=HIGH';
    renderList();
    expect(await screen.findByRole('table')).toBeInTheDocument();

    const menu = openFilter('errands:column.errand_type');
    expect(menu.getAllByRole('menuitemcheckbox').map((box) => box.getAttribute('value'))).toEqual(['ROOT/A', 'ROOT/B']);
    fireEvent.click(menu.getByRole('menuitemcheckbox', { name: 'Service' }));
    expect(Object.fromEntries(lastQuery())).toMatchObject({ page: '1', size: '30', priority: 'HIGH', type: 'ROOT/B' });
  });

  it('lists the errands that match the filters', async () => {
    mocks.query = `type=ROOT/A&priority=HIGH,LOW&channel=PHONE&assignee=${mockAdUsername}&from=2026-11-01&to=2026-11-30`;
    renderList();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: {
          status: [],
          type: ['ROOT/A'],
          priority: ['HIGH', 'LOW'],
          channel: ['PHONE'],
          assignee: [mockAdUsername],
          from: '2026-11-01',
          to: '2026-11-30',
        },
      })
    );
  });

  it('finds handlers by name', async () => {
    mockedGetAdmins.mockResolvedValue([
      { name: mockAdUsername, displayName: mockAdDisplayName },
      { name: mockSecondaryAdUsername, displayName: mockSecondaryAdDisplayName },
    ]);
    renderList();
    await screen.findByRole('cell', { name: mockAdDisplayName });

    const menu = openFilter('errands:column.assignee');
    fireEvent.change(menu.getByRole('textbox', { name: 'errands:filter.search' }), { target: { value: 'annan' } });
    expect(menu.getAllByRole('menuitemcheckbox')).toHaveLength(1);
    fireEvent.click(menu.getByRole('menuitemcheckbox', { name: mockSecondaryAdDisplayName }));
    expect(lastQuery().get('assignee')).toBe(mockSecondaryAdUsername);
  });

  it('filters on registration dates with the button', async () => {
    renderList();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    openFilter('errands:column.created');
    fireEvent.change(screen.getByLabelText('errands:filter.from'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('errands:filter.to'), { target: { value: '2026-11-01' } });
    expect(screen.getByRole('button', { name: 'errands:filter.apply' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('errands:filter.to'), { target: { value: '2026-11-20' } });
    expect(replaceState).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'errands:filter.apply' }));
    expect(Object.fromEntries(lastQuery())).toMatchObject({ from: '2026-11-10', to: '2026-11-20' });
  });

  it('removes one filter, or all of them', async () => {
    mocks.query = 'priority=HIGH,LOW&from=2026-11-01';
    renderList();
    expect(await screen.findByRole('table')).toBeInTheDocument();

    const [firstChip] = screen.getAllByRole('button', { name: 'errands:filter.remove' });
    if (firstChip) fireEvent.click(firstChip);
    expect(Object.fromEntries(lastQuery())).toMatchObject({ priority: 'LOW', from: '2026-11-01' });

    fireEvent.click(screen.getByRole('button', { name: 'errands:filter.clear' }));
    expect([...lastQuery().keys()]).toEqual(['page', 'size', 'sort']);
  });

  it('says when nothing matches the filters', async () => {
    mocks.query = 'priority=HIGH';
    mockedGet.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 });
    renderList();
    expect(await screen.findByText('errands:no_match')).toBeInTheDocument();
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
