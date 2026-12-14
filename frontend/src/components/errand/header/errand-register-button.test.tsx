import { createSupportErrand } from '@services/supportmanagement/support-errand-service';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useController, useFormState } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import ErrandRegisterButton from './errand-register-button.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ createSupportErrand: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const mockedCreate = vi.mocked(createSupportErrand);

const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  return <input aria-label="description" {...field} />;
};

const Changed = () => <span>{useFormState().isDirty ? 'changed' : 'unchanged'}</span>;

const renderRegister = () =>
  render(
    <ErrandForm>
      <Description />
      <Changed />
      <ErrandRegisterButton />
    </ErrandForm>
  );

const register = () => {
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:register_errand.button' }));
};

describe('ErrandRegisterButton', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('registers the errand with what was filled in and opens it as stored', async () => {
    mockedCreate.mockResolvedValue({ id: 'e1', errandNumber: 'NOT-26120002' });
    renderRegister();
    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'Ringde om bygglov' } });

    register();

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/arende/NOT-26120002');
    });
    expect(mockedCreate).toHaveBeenCalledWith({ description: 'Ringde om bygglov', labels: [], channel: 'PHONE' });
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:register_errand.registered' });
    // Leaving for the stored errand does not ask about changes not saved.
    expect(screen.getByText('unchanged')).toBeInTheDocument();
  });

  it('registers an errand with nothing filled in', async () => {
    mockedCreate.mockResolvedValue({ id: 'e1', errandNumber: 'NOT-26120003' });
    renderRegister();

    register();

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/arende/NOT-26120003');
    });
    expect(mockedCreate).toHaveBeenCalledWith({ description: '', labels: [], channel: 'PHONE' });
  });

  it('stays on the new errand, with its changes, when it cannot be registered', async () => {
    mockedCreate.mockRejectedValue(new Error('500'));
    renderRegister();
    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'Ringde om bygglov' } });

    register();

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:register_errand.failed' });
    });
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText('changed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:register_errand.button' })).toBeEnabled();
  });
});
