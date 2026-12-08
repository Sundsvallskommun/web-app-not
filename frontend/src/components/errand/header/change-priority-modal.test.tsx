import { EnrichedSupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StoredErrand } from '../save/stored-errand';
import ChangePriorityModal from './change-priority-modal.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedUpdate = vi.mocked(updateSupportErrand);
const errand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  errandNumber: 'NOT-26120001',
  status: 'ONGOING',
  priority: EnrichedSupportErrandPriorityEnum.MEDIUM,
};

const renderModal = (stored: StoredErrand = errand) => {
  const onClose = vi.fn();
  render(<ChangePriorityModal errand={stored} onClose={onClose} />);
  return onClose;
};

const choosePriority = (priority: string) => {
  fireEvent.change(screen.getByLabelText('supporterrand:change_priority.label'), { target: { value: priority } });
};

describe('ChangePriorityModal', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    toast.mockReset();
    useErrandStore.getState().setErrand(errand);
  });

  it("offers the priorities, highest first, starting at the errand's", () => {
    renderModal();
    expect(screen.getByLabelText<HTMLSelectElement>('supporterrand:change_priority.label').value).toBe('MEDIUM');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'supporterrand:priority.HIGH',
      'supporterrand:priority.MEDIUM',
      'supporterrand:priority.LOW',
    ]);
  });

  it('saves only the new priority, keeps the saved errand and closes', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, priority: EnrichedSupportErrandPriorityEnum.HIGH, version: 4 });
    const onClose = renderModal();

    choosePriority('HIGH');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { priority: 'HIGH' });
    expect(useErrandStore.getState().errand?.priority).toBe('HIGH');
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ status: 'success' }));
  });

  it('asks for a priority when the errand has none', () => {
    renderModal({ ...errand, priority: undefined });
    expect(screen.getByLabelText<HTMLSelectElement>('supporterrand:change_priority.label').value).toBe('');
    expect(screen.getByRole('button', { name: 'common:save' })).toBeDisabled();
  });

  it('closes without saving when the priority is unchanged', () => {
    const onClose = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
    expect(onClose).toHaveBeenCalled();
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('stays open and says so when saving fails', async () => {
    mockedUpdate.mockRejectedValue(new Error('Request failed'));
    const onClose = renderModal();

    choosePriority('LOW');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
    });
    expect(onClose).not.toHaveBeenCalled();
  });
});
