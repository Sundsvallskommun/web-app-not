import { EnrichedSupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { useMetadataStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import ErrandHeader from './errand-header.component';

const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  errandNumber: 'NOT-26120001',
  status: 'NEW',
  priority: EnrichedSupportErrandPriorityEnum.MEDIUM,
  labels: [{ classification: 'CATEGORY', displayName: 'Etableringsärende' }],
  created: '2026-11-23T08:50:00',
};

describe('ErrandHeader', () => {
  beforeEach(() => {
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW', displayName: 'Inkommet' }] });
  });

  it('shows the type, status, priority, number and handler', () => {
    render(<ErrandHeader errand={{ ...errand, assignedUserId: 'car25chr' }} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Etableringsärende' })).toBeInTheDocument();
    expect(screen.getByText('Inkommet')).toBeInTheDocument();
    expect(screen.getByText('supporterrand:priority.MEDIUM')).toBeInTheDocument();
    expect(screen.getByText('NOT-26120001')).toBeInTheDocument();
    expect(screen.getByText('car25chr')).toBeInTheDocument();
  });

  it('says the errand is unassigned when no one handles it', () => {
    render(<ErrandHeader errand={errand} />);
    expect(screen.getByText('supporterrand:header.unassigned')).toBeInTheDocument();
  });

  it('falls back to the status name when the metadata does not know it', () => {
    render(<ErrandHeader errand={{ ...errand, status: 'ONGOING' }} />);
    expect(screen.getByText('ONGOING')).toBeInTheDocument();
  });

  it('offers closing, parking, when it was saved and a menu of further actions', () => {
    render(<ErrandHeader errand={errand} />);
    expect(screen.getByRole('button', { name: 'supporterrand:header.close' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:header.park' })).toBeInTheDocument();
    expect(screen.getByText('supporterrand:header.saved')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.more' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'supporterrand:header.menu.change_priority',
      'supporterrand:header.menu.change_status',
      'supporterrand:header.menu.mark_secret',
      'supporterrand:header.menu.hand_over',
    ]);
  });

  it('opens the status dialog from the menu', () => {
    render(<ErrandHeader errand={errand} />);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:header.more' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:header.menu.change_status' }));
    expect(screen.getByRole('dialog', { name: 'supporterrand:change_status.title' })).toBeInTheDocument();
  });

  it('offers only reopening a closed errand, with the menu of further actions disabled', () => {
    render(<ErrandHeader errand={{ ...errand, status: 'SOLVED' }} />);
    expect(screen.getByRole('button', { name: 'supporterrand:header.reopen' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'supporterrand:header.more' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'supporterrand:header.close' })).not.toBeInTheDocument();
  });

  it('shows only the heading for a new errand', () => {
    render(<ErrandHeader />);
    expect(screen.getByRole('heading', { level: 1, name: 'supporterrand:new_errand' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
