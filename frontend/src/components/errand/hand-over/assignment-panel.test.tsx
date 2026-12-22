import { SupportRequestTargetSystemEnum } from '@data-contracts/backend/data-contracts';
import { getSupportAttachments } from '@services/supportmanagement/support-attachment-service';
import { getSupportRequestTargets, sendSupportRequest } from '@services/supportmanagement/support-request-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { StoredErrand } from '../save/stored-errand';
import AssignmentPanel from './assignment-panel.component';

vi.mock('@services/supportmanagement/support-request-service', () => ({
  getSupportRequestTargets: vi.fn(),
  sendSupportRequest: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-attachment-service', () => ({ getSupportAttachments: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedTargets = vi.mocked(getSupportRequestTargets);
const mockedSend = vi.mocked(sendSupportRequest);
const mockedAttachments = vi.mocked(getSupportAttachments);

const TARGET = 'TARGET_NAMESPACE';
const OTHER_TARGET = 'OTHER_TARGET_NAMESPACE';
const CASEDATA_TARGET = 'SBK_MEX';
const ATTACHMENT_ID = '7d1c2c0e-58a3-4c43-9a43-1b9f3a1f2b10';

const errand: StoredErrand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  status: 'ONGOING',
  stakeholders: [
    { stakeholderKey: 'customer-key', role: 'PRIMARY', firstName: 'Kim', lastName: 'Kund' },
    { stakeholderKey: 'contact-key', role: 'CONTACT', organizationName: 'Bolaget AB' },
  ],
  places: [
    { propertyDesignation: 'SUNDSVALL GRANLO 1:53', street: 'Granlovägen 1' },
    { propertyDesignation: 'SUNDSVALL BALDER 4' },
  ],
};

const renderPanel = (shown: StoredErrand = errand) => {
  const onSent = vi.fn();
  const onClose = vi.fn();
  useErrandStore.getState().setErrand(shown);
  render(
    <ErrandForm errand={shown}>
      <AssignmentPanel errand={shown} onSent={onSent} onClose={onClose} />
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
};

const typeTitle = (title: string) => {
  fireEvent.change(screen.getByLabelText(/supporterrand:assignment.title_label/), { target: { value: title } });
};

const submit = () => screen.getByRole('button', { name: 'supporterrand:assignment.submit' });

const result = {
  errandId: 'new-errand',
  errandNumber: 'TGT-26000001',
  namespace: TARGET,
  relationId: 'relation',
  failedAttachmentIds: [],
  messageSent: true,
};

describe('AssignmentPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useErrandStore.setState({ stale: false });
    mockedTargets.mockResolvedValue([
      {
        namespace: TARGET,
        displayName: 'Mottagaren',
        system: SupportRequestTargetSystemEnum.SUPPORT_MANAGEMENT,
        contactReasons: ['Fråga'],
      },
      {
        namespace: OTHER_TARGET,
        displayName: 'Andra mottagaren',
        system: SupportRequestTargetSystemEnum.SUPPORT_MANAGEMENT,
        contactReasons: [],
      },
      {
        namespace: CASEDATA_TARGET,
        displayName: 'MEX',
        system: SupportRequestTargetSystemEnum.CASE_DATA,
        contactReasons: [],
      },
    ]);
    mockedAttachments.mockResolvedValue([{ id: ATTACHMENT_ID, fileName: 'karta.pdf' }]);
    mockedSend.mockResolvedValue(result);
  });

  it('sends the uppdrag with the chosen stakeholders, places, attachments and message, keeping the errand open', async () => {
    const { onSent, onClose } = renderPanel();
    const relationsVersion = useErrandStore.getState().relationsVersion;
    await chooseTarget();
    typeTitle(' Dra fram el ');
    fireEvent.change(screen.getByLabelText('supporterrand:assignment.description'), {
      target: { value: 'Till scenen' },
    });
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.contact_reason'), { target: { value: 'Fråga' } });
    fireEvent.click(screen.getByLabelText('Bolaget AB (CONTACT)'));
    fireEvent.click(screen.getByLabelText('Granlovägen 1, SUNDSVALL BALDER 4'));
    fireEvent.click(await screen.findByLabelText('karta.pdf'));
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.message'), { target: { value: ' Ring kunden ' } });

    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedSend).toHaveBeenCalledWith(
      errand.id,
      {
        targetNamespace: TARGET,
        title: 'Dra fram el',
        description: 'Till scenen',
        contactReason: 'Fråga',
        stakeholderKeys: ['contact-key'],
        includePlaces: true,
        attachmentIds: [ATTACHMENT_ID],
        message: 'Ring kunden',
      },
      expect.stringMatching(/^[0-9a-f-]{36}$/),
      3
    );
    expect(onSent).toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith({ status: 'success', message: 'supporterrand:assignment.sent' });
    expect(useErrandStore.getState().errand).toEqual(errand);
    // So the messages offer the new errand at once.
    expect(useErrandStore.getState().relationsVersion).toBe(relationsVersion + 1);
  });

  it('sends stakeholders, places and attachments to Casedata, but no contact reason or message, which it shows locked', async () => {
    const { onClose } = renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.contact_reason'), { target: { value: 'Fråga' } });
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.message'), { target: { value: 'Ring kunden' } });
    await chooseTarget(CASEDATA_TARGET);
    fireEvent.click(screen.getByLabelText('Bolaget AB (CONTACT)'));
    fireEvent.click(screen.getByLabelText('Granlovägen 1, SUNDSVALL BALDER 4'));
    fireEvent.click(await screen.findByLabelText('karta.pdf'));
    fireEvent.change(screen.getByLabelText('supporterrand:assignment.description'), {
      target: { value: 'Till scenen' },
    });

    expect(screen.getByText('supporterrand:assignment.casedata_gaps')).toBeInTheDocument();
    expect(screen.getByLabelText(/supporterrand:assignment.title_label/)).toBeEnabled();
    expect(screen.getByLabelText('Bolaget AB (CONTACT)')).toBeEnabled();
    expect(screen.getByLabelText('supporterrand:hand_over.message')).toBeDisabled();

    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedSend).toHaveBeenCalledWith(
      errand.id,
      {
        targetNamespace: CASEDATA_TARGET,
        title: 'Dra fram el',
        description: 'Till scenen',
        stakeholderKeys: ['contact-key'],
        includePlaces: true,
        attachmentIds: [ATTACHMENT_ID],
      },
      expect.stringMatching(/^[0-9a-f-]{36}$/),
      3
    );
  });

  it('sends no stakeholders, places or attachments unless chosen', async () => {
    renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());

    await waitFor(() => {
      expect(mockedSend).toHaveBeenCalled();
    });
    expect(mockedSend.mock.calls[0]?.[1]).toMatchObject({
      stakeholderKeys: [],
      includePlaces: false,
      attachmentIds: [],
    });
  });

  it('offers identical stakeholders once, as they share a key', async () => {
    const [customer] = errand.stakeholders ?? [];
    renderPanel({ ...errand, stakeholders: customer ? [customer, customer] : [] });
    await chooseTarget();

    expect(screen.getAllByLabelText('Kim Kund (PRIMARY)')).toHaveLength(1);
  });

  it('says so, and sends no places, when the errand has none', async () => {
    renderPanel({ ...errand, places: [] });
    await chooseTarget();
    typeTitle('Dra fram el');

    expect(screen.getByText('supporterrand:assignment.no_places')).toBeInTheDocument();
    fireEvent.click(submit());

    await waitFor(() => {
      expect(mockedSend).toHaveBeenCalled();
    });
    expect(mockedSend.mock.calls[0]?.[1]).toMatchObject({ includePlaces: false });
  });

  it('offers the contact reasons of the verksamhet chosen, if it has any', async () => {
    renderPanel();
    await chooseTarget(OTHER_TARGET);

    expect(screen.queryByLabelText('supporterrand:hand_over.contact_reason')).not.toBeInTheDocument();
  });

  it('says so when no verksamhet can receive an uppdrag', async () => {
    mockedTargets.mockResolvedValue([]);
    renderPanel();

    expect(await screen.findByText('supporterrand:hand_over.no_targets')).toBeInTheDocument();
  });

  it('asks for a title', async () => {
    renderPanel();
    await chooseTarget();

    expect(submit()).toBeDisabled();
    typeTitle('Dra fram el');
    expect(submit()).toBeEnabled();
  });

  it('warns when a file did not go with the uppdrag', async () => {
    mockedSend.mockResolvedValue({ ...result, failedAttachmentIds: [ATTACHMENT_ID] });
    renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({
        status: 'warning',
        message: 'supporterrand:assignment.sent supporterrand:assignment.missing_attachments',
        duration: null,
        closeable: true,
      });
    });
  });

  it('names everything that did not go with the uppdrag in one warning that stays', async () => {
    mockedSend.mockResolvedValue({
      errandId: 'new-errand',
      namespace: TARGET,
      failedAttachmentIds: [],
      messageSent: false,
    });
    renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');
    fireEvent.change(screen.getByLabelText('supporterrand:hand_over.message'), { target: { value: 'Ring kunden' } });

    fireEvent.click(submit());

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({
        status: 'warning',
        message:
          'supporterrand:assignment.sent_without_number supporterrand:assignment.missing_relation supporterrand:assignment.missing_message',
        duration: null,
        closeable: true,
      });
    });
  });

  it('marks the errand stale and closes when it changed since it was read', async () => {
    mockedSend.mockRejectedValue(
      new AxiosError('Precondition failed', '412', undefined, undefined, {
        status: 412,
        statusText: 'Precondition Failed',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      })
    );
    const { onClose } = renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(useErrandStore.getState().stale).toBe(true);
  });

  it('stays open and says so when the uppdrag cannot be sent, retrying with the same key', async () => {
    mockedSend.mockRejectedValueOnce(new Error('Gateway'));
    const { onClose } = renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());

    expect(await screen.findByText('supporterrand:assignment.failed')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(submit());
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(mockedSend.mock.calls[1]?.[2]).toBe(mockedSend.mock.calls[0]?.[2]);
  });

  it('sends a changed request after a failure with a new key, so it is not taken for the first', async () => {
    mockedSend.mockRejectedValueOnce(new Error('Gateway'));
    renderPanel();
    await chooseTarget();
    typeTitle('Dra fram el');

    fireEvent.click(submit());
    expect(await screen.findByText('supporterrand:assignment.failed')).toBeInTheDocument();

    typeTitle('Dra fram vatten');
    fireEvent.click(submit());
    await waitFor(() => {
      expect(mockedSend).toHaveBeenCalledTimes(2);
    });
    expect(mockedSend.mock.calls[1]?.[2]).not.toBe(mockedSend.mock.calls[0]?.[2]);
  });
});
