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
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { StoredErrand } from '../save/stored-errand';
import AssignmentPanel from './assignment-panel.component';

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
const SENT_TARGET = 'SENT_TARGET_NAMESPACE';

const errand: StoredErrand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, status: 'ONGOING' };

const label = (id: string, classification: string): SupportMetadataLabel => ({
  id,
  classification,
  resourceName: id,
  displayName: `Namn ${id}`,
});

const preview: SupportHandoverPreview = {
  labelTree: [label('category', 'CATEGORY')],
  suggestedLabel: { id: 'category' },
  nearestLabels: [],
  contactReasons: ['Fråga'],
  suggestedContactReason: 'Fråga',
  copied: { stakeholderCount: 0, externalTagCount: 0, attachmentCount: 2 },
  notCopyable: [],
  warnings: [],
};

const renderPanel = () => {
  const onSent = vi.fn();
  const onClose = vi.fn();
  useErrandStore.getState().setErrand(errand);
  render(
    <ErrandForm errand={errand}>
      <AssignmentPanel errand={errand} onSent={onSent} onClose={onClose} />
    </ErrandForm>
  );
  return { onSent, onClose };
};

const chooseTarget = async (namespace = TARGET) => {
  const select = screen.getByLabelText<HTMLSelectElement>(/supporterrand:hand_over.target/);
  await waitFor(() => {
    expect(select).toBeEnabled();
  });
  fireEvent.change(select, { target: { value: namespace } });
  await screen.findByText('supporterrand:hand_over.suggested');
};

const typeTitle = (title: string) => {
  fireEvent.change(screen.getByLabelText(/supporterrand:assignment.title_label/), { target: { value: title } });
};

const submit = () => screen.getByRole('button', { name: 'supporterrand:assignment.submit' });

describe('AssignmentPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedTargets.mockResolvedValue([
      { namespace: TARGET, displayName: 'Mottagaren' },
      { namespace: SENT_TARGET, displayName: 'Redan mottagare' },
    ]);
    mockedRelations.mockResolvedValue([
      {
        id: 'relation',
        type: 'HANDOVER',
        direction: ErrandRelationDirectionEnum.OUTGOING,
        removable: false,
        related: { resourceId: 'sent-errand', type: 'case', service: 'supportmanagement', namespace: SENT_TARGET },
        relatedErrand: { errandNumber: 'SNT-26000001' },
      },
    ]);
    mockedPreview.mockResolvedValue(preview);
    mockedHandOver.mockResolvedValue({
      errandId: 'new-errand',
      errandNumber: 'TGT-26000001',
      namespace: TARGET,
      messageSent: false,
    });
  });

  it('sends the uppdrag, keeping the errand open, and lists it', async () => {
    const { onSent, onClose } = renderPanel();
    await chooseTarget();
    typeTitle(' Dra fram el ');
    fireEvent.change(screen.getByLabelText('supporterrand:assignment.description'), {
      target: { value: 'Till scenen' },
    });

    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedHandOver).toHaveBeenCalledWith(
      errand.id,
      {
        targetNamespace: TARGET,
        closeErrand: false,
        shareAttachments: true,
        title: 'Dra fram el',
        description: 'Till scenen',
        labelIds: ['category'],
        contactReason: 'Fråga',
      },
      expect.stringMatching(/^[0-9a-f-]{36}$/)
    );
    expect(onSent).toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:assignment.sent' });
    expect(useErrandStore.getState().errand).toEqual(errand);
  });

  it('keeps the attachments back when they are not to be shared', async () => {
    renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');
    fireEvent.click(screen.getByLabelText('supporterrand:assignment.share_attachments'));

    fireEvent.click(submit());

    await waitFor(() => {
      expect(mockedHandOver).toHaveBeenCalled();
    });
    expect(mockedHandOver.mock.calls[0]?.[1]).toMatchObject({ shareAttachments: false });
  });

  it('asks for a title', async () => {
    renderPanel();
    await chooseTarget();

    expect(submit()).toBeDisabled();
    typeTitle('Dra fram el');
    expect(submit()).toBeEnabled();
  });

  it('does not offer a verksamhet the uppdrag was sent to before', async () => {
    renderPanel();

    const option = await screen.findByRole<HTMLOptionElement>('option', {
      name: 'supporterrand:hand_over.sent_before_with_number',
    });
    expect(option.value).toBe(SENT_TARGET);
    expect(option).toBeDisabled();
  });

  it('stays open and says so when the uppdrag cannot be sent', async () => {
    mockedHandOver.mockRejectedValue(new Error('Gateway'));
    const { onClose } = renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());

    expect(await screen.findByText('supporterrand:assignment.failed')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
