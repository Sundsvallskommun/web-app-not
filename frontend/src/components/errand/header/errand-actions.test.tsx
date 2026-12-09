import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { emptyUser } from '@services/user-service/defaults';
import { useErrandStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockColleagueAdUsername, mockOwnAdUsername } from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandActions from './errand-actions.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));

const mockedUpdate = vi.mocked(updateSupportErrand);
const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  errandNumber: 'NOT-26120001',
  status: 'NEW',
  assignedUserId: mockOwnAdUsername,
};

describe('ErrandActions', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    useErrandStore.getState().reset();
    // The errand shown is the one open in the store, which a save updates.
    useErrandStore.getState().setErrand(errand);
    useUserStore.setState({ user: { ...emptyUser, username: mockOwnAdUsername } });
  });

  it.each([
    ['someone else has', mockColleagueAdUsername],
    ['no one has', undefined],
  ])('offers only taking an open errand %s', async (_case, assignedUserId) => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING' });
    render(<ErrandActions errand={{ ...errand, assignedUserId }} />);

    expect(screen.queryByRole('button', { name: 'supporterrand:header.close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:header.park' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:assign_errand.take' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { assignedUserId: mockOwnAdUsername, status: 'ONGOING' });
    });
  });

  it('offers closing and parking an open errand', () => {
    render(<ErrandActions errand={errand} />);
    expect(screen.getByRole('button', { name: 'supporterrand:header.close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:header.park' })).toBeInTheDocument();
  });

  it('closes after the handler confirms', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'SOLVED' });
    render(<ErrandActions errand={errand} />);

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.close' }));
    const dialog = screen.getByRole('dialog', { name: 'supporterrand:close_errand.title' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'supporterrand:header.close' }));

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.status).toBe('SOLVED');
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { status: 'SOLVED' });
  });

  it('parks until the chosen date', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'SUSPENDED' });
    render(<ErrandActions errand={errand} />);

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.park' }));
    fireEvent.change(screen.getByLabelText(/supporterrand:park_errand.until/), { target: { value: '2099-01-15' } });
    const dialog = screen.getByRole('dialog', { name: 'supporterrand:park_errand.title' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'supporterrand:header.park' }));

    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalled();
    });
    expect(mockedUpdate).toHaveBeenCalledWith(
      errand.id,
      3,
      expect.objectContaining({
        status: 'SUSPENDED',
        suspension: expect.objectContaining({
          suspendedTo: expect.stringMatching(/^2099-01-1[45]T/) as unknown,
        }) as unknown,
      })
    );
  });

  it('will not park until a day that has begun', () => {
    render(<ErrandActions errand={errand} />);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.park' }));
    fireEvent.change(screen.getByLabelText(/supporterrand:park_errand.until/), { target: { value: '2000-01-01' } });
    const dialog = screen.getByRole('dialog', { name: 'supporterrand:park_errand.title' });
    expect(within(dialog).getByRole('button', { name: 'supporterrand:header.park' })).toBeDisabled();
  });

  it('resumes a parked errand straight away, clearing the suspension', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING' });
    render(<ErrandActions errand={{ ...errand, status: 'SUSPENDED' }} />);

    expect(screen.queryByRole('button', { name: 'supporterrand:header.park' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.resume' }));

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.status).toBe('ONGOING');
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { status: 'ONGOING', suspension: {} });
  });

  it('offers only reopening a closed errand, which makes it ongoing once the handler confirms', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING' });
    const { container } = render(<ErrandActions errand={{ ...errand, status: 'SOLVED' }} />);

    expect(
      within(container)
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual(['supporterrand:header.reopen']);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.reopen' }));
    const dialog = screen.getByRole('dialog', { name: 'supporterrand:reopen_errand.title' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'supporterrand:reopen_errand.confirm_button' }));

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.status).toBe('ONGOING');
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { status: 'ONGOING' });
  });
});
