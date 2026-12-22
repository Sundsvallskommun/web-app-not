import {
  ErrandRelationDirectionEnum,
  SupportHandoverPreview,
  SupportMetadataLabel,
} from '@data-contracts/backend/data-contracts';
import {
  getHandoverTargets,
  handOverErrand,
  previewHandover,
} from '@services/supportmanagement/support-handover-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { useController } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from '../save/stored-errand';
import HandOverModal from './hand-over-modal.component';

vi.mock('@services/supportmanagement/support-handover-service', () => ({
  getHandoverTargets: vi.fn(),
  previewHandover: vi.fn(),
  handOverErrand: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-relation-service', () => ({ getErrandRelations: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedTargets = vi.mocked(getHandoverTargets);
const mockedPreview = vi.mocked(previewHandover);
const mockedHandOver = vi.mocked(handOverErrand);
const mockedRelations = vi.mocked(getErrandRelations);

const TARGET = 'TARGET_NAMESPACE';
const OTHER_TARGET = 'OTHER_TARGET_NAMESPACE';
const NEW_ERRAND_NUMBER = 'TGT-26000001';

const errand: StoredErrand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, status: 'ONGOING' };

const label = (id: string, classification: string, labels: SupportMetadataLabel[] = []): SupportMetadataLabel => ({
  id,
  classification,
  resourceName: id,
  displayName: `Namn ${id}`,
  labels,
});
const type = label('type', 'TYPE');
const otherCategory = label('other', 'CATEGORY');
const tree = [label('category', 'CATEGORY', [type]), otherCategory];

const preview = (changes: Partial<SupportHandoverPreview> = {}): SupportHandoverPreview => ({
  labelTree: tree,
  suggestedLabel: { id: 'type' },
  nearestLabels: [],
  contactReasons: ['Fråga', 'Klagomål'],
  suggestedContactReason: 'Fråga',
  copied: { title: 'Ett ärende', stakeholderCount: 2, externalTagCount: 0, attachmentCount: 1 },
  notCopyable: [],
  warnings: [],
  ...changes,
});

const closedErrand = { ...errand, version: 5, status: 'SOLVED' };
const result = {
  errandId: 'new-errand',
  errandNumber: NEW_ERRAND_NUMBER,
  namespace: TARGET,
  messageSent: true,
  closedErrand,
};

const conflict = () =>
  new AxiosError('Precondition Failed', '412', undefined, undefined, {
    status: 412,
    statusText: 'Precondition Failed',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });

/** A field saved by hand, to leave the form with unsaved changes. */
const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  return <input aria-label="description" {...field} />;
};

const renderModal = () => {
  const onClose = vi.fn();
  useErrandStore.getState().setErrand(errand);
  render(
    <ErrandForm errand={errand}>
      <Description />
      <HandOverModal errand={errand} onClose={onClose} />
    </ErrandForm>
  );
  return onClose;
};

const chooseTarget = async (namespace = TARGET) => {
  const select = screen.getByLabelText<HTMLSelectElement>(/supporterrand:hand_over.target/);
  await waitFor(() => {
    expect(select).toBeEnabled();
  });
  fireEvent.change(select, { target: { value: namespace } });
};

const submit = () => screen.getByRole('button', { name: 'supporterrand:hand_over.submit' });

describe('HandOverModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedTargets.mockResolvedValue([
      { namespace: TARGET, displayName: 'Mottagaren' },
      { namespace: OTHER_TARGET, displayName: 'Andra mottagaren' },
    ]);
    mockedRelations.mockResolvedValue([]);
    mockedPreview.mockResolvedValue(preview());
    mockedHandOver.mockResolvedValue(result);
  });

  it('hands the errand over with what the preview suggests and the message, closes it, and says so', async () => {
    const onClose = renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');

    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.message'), { target: { value: ' Hej! ' } });
    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedPreview).toHaveBeenCalledWith(errand.id, TARGET);
    expect(mockedHandOver).toHaveBeenCalledWith(
      errand.id,
      {
        targetNamespace: TARGET,
        closeErrand: true,
        shareAttachments: true,
        labelIds: ['type'],
        contactReason: 'Fråga',
        message: 'Hej!',
      },
      expect.stringMatching(/^[0-9a-f-]{36}$/),
      3
    );
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:hand_over.done' });
    expect(useErrandStore.getState().errand).toEqual(closedErrand);
  });

  it('offers the nearest labels when nothing matched, and hands over with the one chosen', async () => {
    mockedPreview.mockResolvedValue(
      preview({ suggestedLabel: undefined, nearestLabels: [{ id: 'other', displayNames: ['Namn other'] }] })
    );
    renderModal();
    await chooseTarget();

    fireEvent.change(await screen.findByLabelText('supporterrand:hand_over.nearest'), { target: { value: 'other' } });
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.contact_reason'), { target: { value: '' } });
    fireEvent.click(submit());

    await waitFor(() => {
      expect(mockedHandOver).toHaveBeenCalled();
    });
    expect(mockedHandOver.mock.calls[0]?.[1]).toEqual({
      targetNamespace: TARGET,
      closeErrand: true,
      shareAttachments: true,
      labelIds: ['other'],
    });
  });

  it('hands over without a categorization when the handler picks none', async () => {
    mockedPreview.mockResolvedValue(
      preview({ suggestedLabel: undefined, contactReasons: [], suggestedContactReason: undefined })
    );
    renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.registration');

    fireEvent.click(submit());

    await waitFor(() => {
      expect(mockedHandOver).toHaveBeenCalled();
    });
    expect(mockedHandOver.mock.calls[0]?.[1]).toEqual({
      targetNamespace: TARGET,
      closeErrand: true,
      shareAttachments: true,
      labelIds: [],
    });
    expect(screen.queryByLabelText('supporterrand:hand_over.contact_reason')).not.toBeInTheDocument();
  });

  it('only closes an errand already handed over to the namespace, without a preview', async () => {
    mockedRelations.mockResolvedValue([
      {
        id: 'relation',
        type: 'HANDOVER',
        direction: ErrandRelationDirectionEnum.OUTGOING,
        removable: false,
        related: { resourceId: 'new-errand', type: 'case', service: 'supportmanagement', namespace: TARGET },
        relatedErrand: { caseId: 'new-errand', errandNumber: NEW_ERRAND_NUMBER },
      },
    ]);
    renderModal();
    await waitFor(() => {
      expect(mockedRelations).toHaveBeenCalled();
    });
    await chooseTarget();

    expect(screen.getByText('supporterrand:hand_over.earlier_with_number')).toBeInTheDocument();
    expect(mockedPreview).not.toHaveBeenCalled();

    fireEvent.click(submit());
    await waitFor(() => {
      expect(mockedHandOver).toHaveBeenCalled();
    });
    expect(mockedHandOver.mock.calls[0]?.[1]).toEqual({
      targetNamespace: TARGET,
      closeErrand: true,
      shareAttachments: true,
      labelIds: [],
    });
  });

  it('asks for unsaved changes to be saved first', async () => {
    renderModal();
    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'Ändrad' } });
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');

    expect(screen.getByText('supporterrand:hand_over.unsaved')).toBeInTheDocument();
    expect(submit()).toBeDisabled();
  });

  it('stays open on a failure, and retries the same handover with the same key', async () => {
    mockedHandOver.mockRejectedValueOnce(new Error('Gateway'));
    const onClose = renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');

    fireEvent.click(submit());
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:hand_over.failed' });
    });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(submit());
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    const [first, second] = mockedHandOver.mock.calls;
    expect(second?.[2]).toBe(first?.[2]);
  });

  it('uses a key of its own for each namespace', async () => {
    mockedHandOver.mockRejectedValue(new Error('Gateway'));
    renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');
    fireEvent.click(submit());
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:hand_over.failed' });
    });

    await chooseTarget(OTHER_TARGET);
    await screen.findByText('supporterrand:hand_over.suggested');
    fireEvent.click(submit());
    await waitFor(() => {
      expect(mockedHandOver).toHaveBeenCalledTimes(2);
    });

    const [first, second] = mockedHandOver.mock.calls;
    expect(second?.[2]).not.toBe(first?.[2]);
  });

  it('closes and leaves it to the view when someone changed the errand meanwhile', async () => {
    mockedHandOver.mockRejectedValue(conflict());
    const onClose = renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');

    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(useErrandStore.getState().stale).toBe(true);
    expect(toast).not.toHaveBeenCalled();
  });

  it('warns when the errand was handed over but the message could not be written', async () => {
    mockedHandOver.mockResolvedValue({ ...result, messageSent: false });
    renderModal();
    await chooseTarget();
    await screen.findByText('supporterrand:hand_over.suggested');
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.message'), { target: { value: 'Hej!' } });

    fireEvent.click(submit());

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({
        status: 'warning',
        message: 'supporterrand:hand_over.done_without_message',
      });
    });
  });

  it('says when no namespace is set up to hand over to', async () => {
    mockedTargets.mockResolvedValue([]);
    renderModal();

    expect(await screen.findByText('supporterrand:hand_over.no_targets')).toBeInTheDocument();
    expect(submit()).toBeDisabled();
  });

  it('tells when the preview cannot be read', async () => {
    mockedPreview.mockRejectedValue(new Error('Gateway'));
    renderModal();
    await chooseTarget();

    expect(await screen.findByText('supporterrand:hand_over.preview_failed')).toBeInTheDocument();
    expect(submit()).toBeDisabled();
  });

  it('tells that the verksamheter are being read until they arrive', async () => {
    let arrive: (targets: Awaited<ReturnType<typeof getHandoverTargets>>) => void = () => undefined;
    mockedTargets.mockReturnValue(
      new Promise((resolve) => {
        arrive = resolve;
      })
    );
    renderModal();

    expect(await screen.findByText('supporterrand:hand_over.loading_targets')).toBeInTheDocument();
    expect(screen.getByLabelText(/supporterrand:hand_over.target/)).toBeDisabled();

    arrive([{ namespace: TARGET, displayName: 'Mottagaren' }]);
    await chooseTarget();
    expect(screen.queryByText('supporterrand:hand_over.loading_targets')).not.toBeInTheDocument();
  });
});
