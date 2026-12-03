import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore, useMetadataStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ChangeStatusModal from './change-status-modal.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedUpdate = vi.mocked(updateSupportErrand);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, errandNumber: 'NOT-26120001', status: 'NEW' };

const renderModal = () => {
  const onClose = vi.fn();
  render(<ChangeStatusModal errand={errand} onClose={onClose} />);
  return onClose;
};

const chooseStatus = (status: string) => {
  fireEvent.change(screen.getByLabelText('supporterrand:change_status.label'), { target: { value: status } });
};

describe('ChangeStatusModal', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    toast.mockReset();
    useErrandStore.getState().setErrand(errand);
    useMetadataStore.getState().setSupportMetadata({
      statuses: [
        { name: 'SOLVED', displayName: 'Avslutat', sortOrder: 3 },
        { name: 'SUSPENDED', displayName: 'Parkerat', sortOrder: 4 },
        { name: 'NEW', displayName: 'Inkommet', sortOrder: 1 },
        { name: 'OLD', displayName: 'Gammal', deprecated: true },
        { name: 'ONGOING', displayName: 'Pågående', sortOrder: 2 },
      ],
    });
  });

  it("offers the namespace's current statuses in order, starting at the errand's, leaving closing and parking to their buttons", () => {
    renderModal();
    const select = screen.getByLabelText<HTMLSelectElement>('supporterrand:change_status.label');
    expect(select.value).toBe('NEW');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Inkommet', 'Pågående']);
  });

  it('asks for a status, and clears the suspension, when the errand is parked', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING' });
    const onClose = vi.fn();
    render(<ChangeStatusModal errand={{ ...errand, status: 'SUSPENDED' }} onClose={onClose} />);

    expect(screen.getByLabelText<HTMLSelectElement>('supporterrand:change_status.label').value).toBe('');
    expect(screen.getByRole('button', { name: 'common:save' })).toBeDisabled();

    chooseStatus('ONGOING');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { status: 'ONGOING', suspension: {} });
  });

  it('saves the new status, keeps the saved errand and closes', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, status: 'ONGOING' });
    const onClose = renderModal();

    chooseStatus('ONGOING');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { status: 'ONGOING' });
    expect(useErrandStore.getState().errand?.status).toBe('ONGOING');
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ status: 'success' }));
  });

  it('closes without saving when the status is unchanged', () => {
    const onClose = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
    expect(onClose).toHaveBeenCalled();
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('stays open and says so when saving fails', async () => {
    mockedUpdate.mockRejectedValue(new Error('Request failed'));
    const onClose = renderModal();

    chooseStatus('ONGOING');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ status: 'error' }));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(useErrandStore.getState().errand?.status).toBe('NEW');
  });

  it('marks the errand stale and closes, without an error, when someone else changed it first', async () => {
    mockedUpdate.mockRejectedValue(
      new AxiosError('Precondition Failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 412,
        statusText: 'Precondition Failed',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      })
    );
    const onClose = renderModal();

    chooseStatus('ONGOING');
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(useErrandStore.getState().stale).toBe(true);
    expect(toast).not.toHaveBeenCalled();
  });

  it('closes on cancel', () => {
    const onClose = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'common:cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
});
