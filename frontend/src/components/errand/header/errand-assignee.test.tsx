import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { getAdmins } from '@services/user-service/admin-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  mockColleagueAdDisplayName,
  mockColleagueAdUsername,
  mockOtherAdDisplayName,
  mockOtherAdUsername,
  mockOwnAdDisplayName,
  mockOwnAdUsername,
} from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandAssignee from './errand-assignee.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));
vi.mock('@services/user-service/admin-service', () => ({ getAdmins: vi.fn() }));

const mockedUpdate = vi.mocked(updateSupportErrand);
const mockedGetAdmins = vi.mocked(getAdmins);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, errandNumber: 'NOT-26120001', status: 'NEW' };
const admins = [
  { name: mockOwnAdUsername, displayName: mockOwnAdDisplayName },
  { name: mockColleagueAdUsername, displayName: mockColleagueAdDisplayName },
  { name: mockOtherAdUsername, displayName: mockOtherAdDisplayName },
];

const openMenu = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /supporterrand:header.assignee_menu/ }));
};

describe('ErrandAssignee', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    mockedGetAdmins.mockReset().mockResolvedValue(admins);
    useErrandStore.getState().reset();
    // The errand shown is the one open in the store, which a save updates.
    useErrandStore.getState().setErrand(errand);
    useUserStore.setState({
      user: { ...emptyUser, username: mockOwnAdUsername, permissions: { canEditSupportManagement: true } },
    });
  });

  it('shows the handler by name', async () => {
    render(<ErrandAssignee errand={{ ...errand, assignedUserId: mockColleagueAdUsername }} />);
    expect(await screen.findByText(mockColleagueAdDisplayName)).toBeInTheDocument();
  });

  it('says the errand is unassigned when no one handles it', () => {
    render(<ErrandAssignee errand={errand} />);
    expect(screen.getByText('supporterrand:header.unassigned')).toBeInTheDocument();
  });

  it('lets the handler take the errand, which starts work on a new one', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING', assignedUserId: mockOwnAdUsername });
    render(<ErrandAssignee errand={errand} />);

    await openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:assign_errand.take' }));

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.assignedUserId).toBe(mockOwnAdUsername);
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { assignedUserId: mockOwnAdUsername, status: 'ONGOING' });
  });

  it('does not offer taking an errand the handler already has', async () => {
    render(<ErrandAssignee errand={{ ...errand, assignedUserId: mockOwnAdUsername }} />);
    await openMenu();
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'supporterrand:assign_errand.assign_other',
    ]);
  });

  it('hands the errand to a colleague picked in the dialog', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING', assignedUserId: mockColleagueAdUsername });
    render(<ErrandAssignee errand={{ ...errand, status: 'ONGOING', assignedUserId: mockOtherAdUsername }} />);

    await openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:assign_errand.assign_other' }));
    const dialog = screen.getByRole('dialog', { name: 'supporterrand:assign_errand.title' });
    const select = within(dialog).getByLabelText('supporterrand:assign_errand.label');

    // The current handler is not offered, and the others come sorted by name.
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.getAttribute('value'))
    ).toEqual(['', mockColleagueAdUsername, mockOwnAdUsername]);
    const assign = within(dialog).getByRole('button', { name: 'supporterrand:assign_errand.confirm' });
    expect(assign).toBeDisabled();

    fireEvent.change(select, { target: { value: mockColleagueAdUsername } });
    fireEvent.click(assign);

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.assignedUserId).toBe(mockColleagueAdUsername);
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { assignedUserId: mockColleagueAdUsername });
    expect(screen.queryByRole('dialog', { name: 'supporterrand:assign_errand.title' })).not.toBeInTheDocument();
  });

  it('cannot be changed once the errand is closed', async () => {
    render(<ErrandAssignee errand={{ ...errand, status: 'SOLVED', assignedUserId: mockOwnAdUsername }} />);
    expect(await screen.findByRole('button', { name: /supporterrand:header.assignee_menu/ })).toBeDisabled();
  });
});
