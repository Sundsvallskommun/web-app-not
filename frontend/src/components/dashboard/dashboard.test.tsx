import { NO_FILTERS } from '@components/errand-list/errand-filters';
import { getSupportErrandCount } from '@services/supportmanagement/errand-count-service';
import { getSupportErrands } from '@services/supportmanagement/errand-list-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useUserStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { mockAdUsername } from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Dashboard from './dashboard.component';

const mocks = vi.hoisted(() => ({ query: '', router: { push: vi.fn() } }));

vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('@services/supportmanagement/errand-list-service', () => ({ getSupportErrands: vi.fn() }));
vi.mock('@services/supportmanagement/errand-count-service', () => ({ getSupportErrandCount: vi.fn() }));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));
vi.mock('@services/supportmanagement/my-todos-service', () => ({ getMyTodos: () => Promise.resolve([]) }));

const mockedGet = vi.mocked(getSupportErrands);
const mockedCount = vi.mocked(getSupportErrandCount);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', errandNumber: 'KC-2020-000001', status: 'NEW' };
const signIn = (username: string) => {
  useUserStore.setState({
    user: { ...emptyUser, username, firstName: 'Test', permissions: { canEditSupportManagement: true } },
  });
};
const replaceState = vi.spyOn(globalThis.history, 'replaceState');
const lastQuery = () => new URLSearchParams(String(replaceState.mock.lastCall?.[2]));

describe('Dashboard', () => {
  beforeEach(() => {
    mocks.query = '';
    replaceState.mockReset();
    mockedGet.mockReset().mockResolvedValue({ content: [errand], totalElements: 1, totalPages: 1 });
    mockedCount.mockReset().mockImplementation(({ status }) => Promise.resolve(status?.includes('SOLVED') ? 2 : 1));
    vi.mocked(getAdmins).mockReset().mockResolvedValue([]);
    signIn(mockAdUsername);
  });

  it('greets the handler and shows the cards still to be built as such', () => {
    render(<Dashboard />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^dashboard:greeting\./);
    expect(screen.getByRole('heading', { name: 'dashboard:events.title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'dashboard:todos.title' })).toBeInTheDocument();
    expect(screen.getAllByText('supporterrand:placeholder')).toHaveLength(1);
  });

  it('lists my open errands, new ones included, with a count per tab', async () => {
    render(<Dashboard />);

    expect(await screen.findByRole('cell', { name: 'KC-2020-000001' })).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: { ...NO_FILTERS, status: ['NEW', 'ONGOING', 'PENDING'], assignee: [mockAdUsername] },
      })
    );
    expect(await screen.findByRole('tab', { name: /closed/ })).toHaveTextContent('2');
    expect(mockedCount).toHaveBeenCalledWith({ status: ['SUSPENDED'], assignedTo: [mockAdUsername] });
  });

  it('opens a tab from its first page and keeps it in the URL', async () => {
    mocks.query = 'page=3';
    render(<Dashboard />);

    fireEvent.click(await screen.findByRole('tab', { name: /suspended/ }));

    expect(Object.fromEntries(lastQuery())).toMatchObject({ flik: 'parkerade', page: '1' });
    // Without waiting for the URL, which the mocked search params never follow.
    expect(mockedGet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 0,
        filters: { ...NO_FILTERS, status: ['SUSPENDED'], assignee: [mockAdUsername] },
      })
    );
    expect(await screen.findByRole('cell', { name: 'KC-2020-000001' })).toBeVisible();
  });

  it('moves to the last page when the one in the URL is past it', async () => {
    mocks.query = 'page=3';
    mockedGet.mockImplementation(({ page }) =>
      Promise.resolve(
        page === 0 ? { content: [errand], totalElements: 1, totalPages: 1 } : { content: [], totalPages: 1 }
      )
    );
    render(<Dashboard />);

    expect(await screen.findByRole('cell', { name: 'KC-2020-000001' })).toBeInTheDocument();
    expect(lastQuery().get('page')).toBe('1');
  });

  it('lists the tab in the URL, leaving the URL as it was', async () => {
    mocks.query = 'flik=avslutade';
    render(<Dashboard />);

    await screen.findByRole('cell', { name: 'KC-2020-000001' });
    expect(replaceState).not.toHaveBeenCalled();
    expect(mockedGet).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { ...NO_FILTERS, status: ['SOLVED'], assignee: [mockAdUsername] } })
    );
  });

  it('waits for the user before fetching', () => {
    signIn('');
    render(<Dashboard />);

    expect(mockedGet).not.toHaveBeenCalled();
    expect(mockedCount).not.toHaveBeenCalled();
  });
});
