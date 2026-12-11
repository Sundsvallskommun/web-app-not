import { EnrichedSupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { emptyUser } from '@services/user-service/defaults';
import { useMetadataStore, useUserStore } from '@stores/index';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { mockColleagueAdUsername, mockOtherAdUsername, mockOwnAdUsername } from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import ErrandHeader from './errand-header.component';

// A new errand is opened as stored once it is registered.
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  errandNumber: 'NOT-26120001',
  status: 'NEW',
  priority: EnrichedSupportErrandPriorityEnum.MEDIUM,
  labels: [{ classification: 'CATEGORY', displayName: 'Etableringsärende' }],
  created: '2026-11-23T08:50:00',
  assignedUserId: mockOwnAdUsername,
};

/** The header lives in the errand form, as on the errand page. */
const renderHeader = (shown?: EnrichedSupportErrand) =>
  render(
    <ErrandForm errand={shown}>
      <ErrandHeader errand={shown} />
    </ErrandForm>
  );

describe('ErrandHeader', () => {
  beforeEach(() => {
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW', displayName: 'Inkommet' }] });
    useUserStore.setState({ user: { ...emptyUser, username: mockOwnAdUsername } });
  });

  it('shows the type, status, priority, number and handler', () => {
    renderHeader({ ...errand, assignedUserId: mockOtherAdUsername });
    expect(screen.getByRole('heading', { level: 1, name: 'Etableringsärende' })).toBeInTheDocument();
    expect(screen.getByText('Inkommet')).toBeInTheDocument();
    expect(screen.getByText('supporterrand:priority.MEDIUM')).toBeInTheDocument();
    expect(screen.getByText('NOT-26120001')).toBeInTheDocument();
    expect(screen.getByText(mockOtherAdUsername)).toBeInTheDocument();
  });

  it('says the errand is unassigned when no one handles it', () => {
    renderHeader({ ...errand, assignedUserId: undefined });
    expect(screen.getByText('supporterrand:header.unassigned')).toBeInTheDocument();
  });

  it('falls back to the status name when the metadata does not know it', () => {
    renderHeader({ ...errand, status: 'ONGOING' });
    expect(screen.getByText('ONGOING')).toBeInTheDocument();
  });

  it('offers closing, parking, when it was saved and a menu of further actions', () => {
    renderHeader(errand);
    expect(screen.getByRole('button', { name: 'supporterrand:header.close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:header.park' })).toBeInTheDocument();
    expect(screen.getByText('supporterrand:header.saved')).toBeInTheDocument();

    const more = screen.getByRole('button', { name: 'supporterrand:header.more' });
    fireEvent.click(more);
    const moreMenu = screen.getByRole('menu', { name: 'supporterrand:header.more' });
    expect(
      within(moreMenu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent)
    ).toEqual([
      'supporterrand:header.menu.change_priority',
      'supporterrand:header.menu.change_status',
      'supporterrand:header.menu.mark_secret',
      'supporterrand:header.menu.hand_over',
    ]);
  });

  it('opens the status dialog from the menu', () => {
    renderHeader(errand);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.more' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:header.menu.change_status' }));
    expect(screen.getByRole('dialog', { name: 'supporterrand:change_status.title' })).toBeInTheDocument();
  });

  it('opens the priority dialog from the menu', () => {
    renderHeader(errand);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.more' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:header.menu.change_priority' }));
    expect(screen.getByRole('dialog', { name: 'supporterrand:change_priority.title' })).toBeInTheDocument();
  });

  it.each(['change_priority', 'change_status'])("lets anyone use %s on someone else's errand", (action) => {
    renderHeader({ ...errand, assignedUserId: mockColleagueAdUsername });
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.more' }));
    fireEvent.click(screen.getByRole('menuitem', { name: `supporterrand:header.menu.${action}` }));
    expect(screen.getByRole('dialog', { name: `supporterrand:${action}.title` })).toBeInTheDocument();
  });

  it('offers only reopening a closed errand, with the menu of further actions disabled', () => {
    renderHeader({ ...errand, status: 'SOLVED' });
    expect(screen.getByRole('button', { name: 'supporterrand:header.reopen' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'supporterrand:header.more' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'supporterrand:header.close' })).not.toBeInTheDocument();
  });

  it('offers only taking an errand someone else has, beside when it was saved and the menu', () => {
    renderHeader({ ...errand, assignedUserId: mockColleagueAdUsername });
    expect(screen.getByRole('button', { name: 'supporterrand:assign_errand.take' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:header.close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:header.park' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:header.more' })).toBeInTheDocument();
  });

  it('offers only registering a new errand', () => {
    renderHeader();
    expect(screen.getByRole('heading', { level: 1, name: 'supporterrand:new_errand' })).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'supporterrand:register_errand.button',
    ]);
  });
});
