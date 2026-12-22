import { EnrichedSupportErrand, ErrandRelationDirectionEnum } from '@data-contracts/backend/data-contracts';
import { getHandoverTargets } from '@services/supportmanagement/support-handover-service';
import {
  createSupportMeasure,
  deleteSupportMeasure,
  updateSupportMeasure,
} from '@services/supportmanagement/support-measure-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import ErrandMeasures from './errand-measures.component';

vi.mock('@services/supportmanagement/support-measure-service', () => ({
  getSupportMeasures: vi.fn(),
  createSupportMeasure: vi.fn(),
  updateSupportMeasure: vi.fn(),
  deleteSupportMeasure: vi.fn(),
  uploadSupportMeasureAttachment: vi.fn(),
  removeSupportMeasureAttachment: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-handover-service', () => ({
  getHandoverTargets: vi.fn(),
  previewHandover: vi.fn(),
  handOverErrand: vi.fn(),
}));
vi.mock('@services/supportmanagement/support-relation-service', () => ({ getErrandRelations: vi.fn() }));
vi.mock('@services/supportmanagement/support-request-service', () => ({
  getSupportRequestTargets: vi.fn(() => Promise.resolve([])),
  sendSupportRequest: vi.fn(),
}));
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => vi.fn(),
}));

const mockedCreate = vi.mocked(createSupportMeasure);
const mockedUpdate = vi.mocked(updateSupportMeasure);
const mockedDelete = vi.mocked(deleteSupportMeasure);
const mockedRelations = vi.mocked(getErrandRelations);
const mockedTargets = vi.mocked(getHandoverTargets);

const ERRAND_ID = 'errand-id';
const drawing = {
  id: 'drawing',
  type: 'EXTERNAL',
  title: 'Skicka ritning',
  status: 'ACTIVE',
  created: dayjs('2026-04-12T10:00').format(),
};
const errand: EnrichedSupportErrand = {
  id: ERRAND_ID,
  version: 3,
  status: 'ONGOING',
  measures: [drawing, { id: 'call', type: 'INTERNAL', title: 'Ring tillbaka' }],
};

const Shown = () => <ErrandMeasures errand={useErrandStore((store) => store.errand)} />;

const showErrand = (shown: EnrichedSupportErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  // The card sits in the errand form, as in the errand view.
  render(
    <ErrandForm errand={shown}>
      <Shown />
    </ErrandForm>
  );
};

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));

/** Starts something new from the card's "Nytt" menu. */
const startNew = (choice: 'assignment' | 'add') => {
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:measures.new' }));
  fireEvent.click(screen.getByRole('menuitem', { name: `supporterrand:measures.new_${choice}` }));
};

const relation = (id: string, type: string, direction: ErrandRelationDirectionEnum, namespace: string) => ({
  id,
  type,
  direction,
  removable: false,
  related: { resourceId: `${id}-errand`, type: 'case', service: 'supportmanagement', namespace },
});

describe('ErrandMeasures', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useErrandStore.getState().reset();
    mockedRelations.mockResolvedValue([]);
    mockedTargets.mockResolvedValue([{ namespace: 'TARGET_NAMESPACE', displayName: 'Mottagaren' }]);
  });

  it('lists the uppdrag sent to verksamheter: the errands it was handed over to, with their status there', async () => {
    mockedRelations.mockResolvedValue([
      {
        ...relation('sent', 'HANDOVER', ErrandRelationDirectionEnum.OUTGOING, 'TARGET_NAMESPACE'),
        created: dayjs('2026-04-14T09:00').format(),
        relatedTitle: 'Dra fram el',
        relatedErrand: { errandNumber: 'TGT-26000001', status: 'Pågående' },
      },
      relation('received', 'HANDOVER', ErrandRelationDirectionEnum.INCOMING, 'TARGET_NAMESPACE'),
      relation('linked', 'LINK', ErrandRelationDirectionEnum.OUTGOING, 'TARGET_NAMESPACE'),
    ]);
    showErrand();

    const list = within(await screen.findByRole('list', { name: 'supporterrand:assignment.list_title' }));
    expect(list.getAllByRole('listitem')).toHaveLength(1);
    expect(list.getByText('Dra fram el')).toBeInTheDocument();
    expect(list.getByText('Mottagaren TGT-26000001')).toBeInTheDocument();
    expect(list.getByText('supporterrand:assignment.sent_on')).toBeInTheDocument();
    expect(list.getByText('Pågående')).toBeInTheDocument();
  });

  it('says when no uppdrag has been sent', async () => {
    showErrand();

    expect(await screen.findByText('supporterrand:assignment.list_empty')).toBeInTheDocument();
  });

  it('opens the panel for a new uppdrag from "Nytt"', async () => {
    showErrand();
    await screen.findByText('supporterrand:assignment.list_empty');

    startNew('assignment');

    expect(await screen.findByRole('dialog', { name: 'supporterrand:assignment.title' })).toBeInTheDocument();
  });

  it("lists the errand's actions for the customer, not its to-dos, with when they were sent", () => {
    showErrand();

    const list = within(screen.getByRole('list', { name: 'supporterrand:customer_actions.title' }));
    expect(list.getByText('Skicka ritning')).toBeInTheDocument();
    expect(list.getByText('supporterrand:customer_actions.sent_on')).toBeInTheDocument();
    expect(list.queryByText('supporterrand:customer_actions.done')).not.toBeInTheDocument();
    expect(list.queryByText('Ring tillbaka')).not.toBeInTheDocument();
  });

  it('marks an action the customer has done', () => {
    showErrand({ ...errand, measures: [{ ...drawing, status: 'COMPLETED' }] });

    const list = within(screen.getByRole('list', { name: 'supporterrand:customer_actions.title' }));
    expect(list.getByText('supporterrand:customer_actions.done')).toBeInTheDocument();
  });

  it('says there are no actions at all once the uppdrag are read and none has been sent', async () => {
    showErrand({ ...errand, measures: [] });

    expect(await screen.findByText('supporterrand:measures.empty_title')).toBeInTheDocument();
    expect(screen.queryByText('supporterrand:customer_actions.empty')).not.toBeInTheDocument();
  });

  it('adds an action for the customer with only a title and a description', async () => {
    mockedCreate.mockResolvedValue({
      measure: { id: 'new', type: 'EXTERNAL', title: 'Skicka intyg', status: 'ACTIVE' },
      errandVersion: 4,
    });
    showErrand();

    startNew('add');
    const modal = dialog('supporterrand:customer_actions.add_title');
    expect(modal.queryByLabelText('supporterrand:todos.due_date')).not.toBeInTheDocument();
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Skicka intyg' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'supporterrand:customer_actions.add' }));

    expect(await screen.findByText('Skicka intyg')).toBeInTheDocument();
    expect(mockedCreate).toHaveBeenCalledWith(ERRAND_ID, 3, { type: 'EXTERNAL', title: 'Skicka intyg' });
    expect(useErrandStore.getState().errand?.version).toBe(4);
  });

  it('changes an action for the customer against the errand version', async () => {
    mockedUpdate.mockResolvedValue({ measure: { ...drawing, title: 'Skicka ny ritning' }, errandVersion: 4 });
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:todos.edit' }));
    const modal = dialog('supporterrand:customer_actions.edit_title');
    fireEvent.change(modal.getByRole('textbox', { name: /supporterrand:todos.title/ }), {
      target: { value: 'Skicka ny ritning' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'common:save' }));

    expect(await screen.findByText('Skicka ny ritning')).toBeInTheDocument();
    expect(mockedUpdate).toHaveBeenCalledWith(ERRAND_ID, 3, 'drawing', { title: 'Skicka ny ritning' });
  });

  it('removes an action for the customer once the handler confirms', async () => {
    mockedDelete.mockResolvedValue(4);
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:todos.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:todos.remove' }));
    fireEvent.click(
      dialog('supporterrand:customer_actions.remove_title').getByRole('button', { name: 'supporterrand:todos.remove' })
    );

    await waitFor(() => {
      expect(screen.queryByText('Skicka ritning')).not.toBeInTheDocument();
    });
    expect(mockedDelete).toHaveBeenCalledWith(ERRAND_ID, 3, 'drawing');
  });

  it('shows the actions of a closed errand without letting them change', () => {
    showErrand({ ...errand, status: 'SOLVED' });

    expect(screen.getByText('Skicka ritning')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:measures.new' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:todos.more_choices' })).not.toBeInTheDocument();
  });
});
