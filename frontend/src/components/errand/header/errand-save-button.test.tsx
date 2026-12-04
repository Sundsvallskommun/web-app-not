import { SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore, useMetadataStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandTypeField from '../details/errand-type/errand-type-field.component';
import ErrandForm from '../form/errand-form.component';
import ErrandSaveButton from './errand-save-button.component';
import { StoredErrand } from './stored-errand';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));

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

const renderSave = (shown: StoredErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  return render(
    <ErrandForm errand={shown}>
      <ErrandTypeField />
      <ErrandSaveButton errand={shown} />
    </ErrandForm>
  );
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

describe('ErrandSaveButton', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    useErrandStore.getState().reset();
    useMetadataStore.getState().setSupportMetadata({
      labels: { labelStructure: [label('flat', 'CATEGORY'), label('deep', 'CATEGORY', [label('type', 'TYPE')])] },
    });
  });

  it('is disabled until the categorization changes', () => {
    renderSave();
    expect(saveButton()).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Namn deep'));

    expect(saveButton()).toBeEnabled();
  });

  it('saves the labels by id and version only, and is then disabled again', async () => {
    const saved = {
      ...errand,
      version: 4,
      labels: [errand.labels?.[0] ?? {}, label('deep', 'CATEGORY'), label('type', 'TYPE')],
    };
    mockedUpdate.mockResolvedValue(saved);
    renderSave();

    fireEvent.click(screen.getByLabelText('Namn deep'));
    fireEvent.click(screen.getByLabelText('Namn type'));
    fireEvent.click(saveButton());

    await waitFor(() => {
      expect(useErrandStore.getState().errand?.version).toBe(4);
    });
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, {
      labels: [
        { id: 'root', version: 1 },
        { id: 'deep', version: 2 },
        { id: 'type', version: 2 },
      ],
    });
    await waitFor(() => {
      expect(saveButton()).toBeDisabled();
    });
  });

  it('does not save a type whose subtype is not picked, and says what is missing until it is', async () => {
    renderSave();

    fireEvent.click(screen.getByLabelText('Namn deep'));
    fireEvent.click(saveButton());

    expect(await screen.findByText('supporterrand:details.categorization_error.incomplete')).toBeInTheDocument();
    expect(mockedUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('Namn type'));

    await waitFor(() => {
      expect(screen.queryByText('supporterrand:details.categorization_error.incomplete')).not.toBeInTheDocument();
    });
  });

  it('marks the errand stale when someone else changed it', async () => {
    mockedUpdate.mockRejectedValue(conflict());
    renderSave();

    fireEvent.click(screen.getByLabelText('Namn deep'));
    fireEvent.click(screen.getByLabelText('Namn type'));
    fireEvent.click(saveButton());

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(true);
    });
  });

  it('cannot save a closed errand', () => {
    renderSave({ ...errand, status: 'SOLVED' });
    expect(saveButton()).toBeDisabled();
  });
});
