import { SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore, useMetadataStore } from '@stores/index';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { useController } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandTypeField from '../details/errand-type/errand-type-field.component';
import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from '../save/stored-errand';
import ErrandSaveButton from './errand-save-button.component';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedUpdate = vi.mocked(updateSupportErrand);

const label = (id: string, classification: string, labels: SupportMetadataLabel[] = []): SupportMetadataLabel => ({
  id,
  version: 2,
  classification,
  resourceName: id,
  displayName: `Namn ${id}`,
  labels,
});

const errand: StoredErrand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  status: 'ONGOING',
  labels: [
    { id: 'root', version: 1, classification: 'ROOT' },
    { id: 'flat', version: 2, classification: 'CATEGORY' },
  ],
};

/** A description saved by hand, as one without autosave is. */
const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  return <input aria-label="description" {...field} />;
};

const renderSave = (shown: StoredErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  return render(
    <ErrandForm errand={shown}>
      <ErrandTypeField />
      <Description />
      <ErrandSaveButton errand={shown} />
    </ErrandForm>
  );
};

const savedErrand = {
  ...errand,
  version: 4,
  labels: [errand.labels?.[0] ?? {}, label('deep', 'CATEGORY'), label('type', 'TYPE')],
};

const pickDeepType = () => {
  fireEvent.click(screen.getByLabelText('Namn deep'));
  fireEvent.click(screen.getByLabelText('Namn type'));
};

const saveButton = () => screen.getByRole('button', { name: 'common:save' });

const conflict = () =>
  new AxiosError('Precondition Failed', '412', undefined, undefined, {
    status: 412,
    statusText: 'Precondition Failed',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

// The type field saves itself once picked all the way down; the Save button covers a pick only part of the way.
describe('Saving the categorization', () => {
  beforeEach(() => {
    mockedUpdate.mockReset().mockResolvedValue(savedErrand);
    toast.mockReset();
    useErrandStore.getState().reset();
    useMetadataStore.getState().setSupportMetadata({
      labels: { labelStructure: [label('flat', 'CATEGORY'), label('deep', 'CATEGORY', [label('type', 'TYPE')])] },
    });
  });

  it('saves a complete pick by itself, by label id and version only, without a toast', async () => {
    renderSave();

    pickDeepType();

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.version).toBe(4);
    });
    expect(mockedUpdate).toHaveBeenCalledTimes(1);
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, {
      labels: [
        { id: 'root', version: 1 },
        { id: 'deep', version: 2 },
        { id: 'type', version: 2 },
      ],
    });
    expect(toast).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(saveButton()).toBeDisabled();
    });
  });

  it('waits quietly on a type whose subtype is not picked, until the handler saves', async () => {
    renderSave();
    expect(saveButton()).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Namn deep'));

    expect(saveButton()).toBeEnabled();
    expect(screen.queryByText('supporterrand:details.categorization_error.incomplete')).not.toBeInTheDocument();

    fireEvent.click(saveButton());

    expect(await screen.findByText('supporterrand:details.categorization_error.incomplete')).toBeInTheDocument();
    expect(mockedUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('Namn type'));

    await waitFor(() => {
      expect(screen.queryByText('supporterrand:details.categorization_error.incomplete')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledTimes(1);
    });
  });

  it('marks the errand stale when someone else changed it, and tells the handler only once', async () => {
    mockedUpdate.mockRejectedValue(conflict());
    renderSave();

    pickDeepType();

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(true);
    });
    expect(mockedUpdate).toHaveBeenCalledTimes(1);
  });

  it('says so when the save fails', async () => {
    mockedUpdate.mockRejectedValue(new Error('down'));
    renderSave();

    pickDeepType();

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:save_errand.failed' });
    });
    expect(useErrandStore.getState().saveFailed).toBe(true);
  });

  it('saves nothing on a closed errand', async () => {
    vi.useFakeTimers();
    try {
      renderSave({ ...errand, status: 'SOLVED' });

      pickDeepType();
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(mockedUpdate).not.toHaveBeenCalled();
      expect(saveButton()).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves a field without autosave by hand, and is then disabled again', async () => {
    mockedUpdate.mockResolvedValue({ ...errand, version: 4, description: 'mine' });
    renderSave();

    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'mine' } });
    fireEvent.click(saveButton());

    await waitFor(() => {
      expect(saveButton()).toBeDisabled();
    });
    expect(mockedUpdate).toHaveBeenCalledTimes(1);
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { description: 'mine' });
  });

  it('saves nothing while a changed field cannot be saved yet', async () => {
    renderSave();

    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'mine' } });
    fireEvent.click(screen.getByLabelText('Namn deep'));
    fireEvent.click(saveButton());

    expect(await screen.findByText('supporterrand:details.categorization_error.incomplete')).toBeInTheDocument();
    expect(mockedUpdate).not.toHaveBeenCalled();
  });
});
