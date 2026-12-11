import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import {
  createSupportMeasure,
  deleteSupportMeasure,
  updateSupportMeasure,
} from '@services/supportmanagement/support-measure-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandMeasures from './errand-measures.component';

vi.mock('@services/supportmanagement/support-measure-service', () => ({
  getSupportMeasures: vi.fn(),
  createSupportMeasure: vi.fn(),
  updateSupportMeasure: vi.fn(),
  deleteSupportMeasure: vi.fn(),
  uploadSupportMeasureAttachment: vi.fn(),
  removeSupportMeasureAttachment: vi.fn(),
}));
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => vi.fn(),
}));

const mockedCreate = vi.mocked(createSupportMeasure);
const mockedUpdate = vi.mocked(updateSupportMeasure);
const mockedDelete = vi.mocked(deleteSupportMeasure);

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
  render(<Shown />);
};

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));

describe('ErrandMeasures', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useErrandStore.getState().reset();
  });

  it("lists the errand's actions for the customer, not its to-dos, with when they were created", () => {
    showErrand();

    const list = within(screen.getByRole('list', { name: 'supporterrand:customer_actions.title' }));
    expect(list.getByText('Skicka ritning')).toBeInTheDocument();
    expect(list.getByText('supporterrand:customer_actions.created')).toBeInTheDocument();
    expect(list.queryByText('Ring tillbaka')).not.toBeInTheDocument();
  });

  it('adds an action for the customer with only a title and a description', async () => {
    mockedCreate.mockResolvedValue({
      measure: { id: 'new', type: 'EXTERNAL', title: 'Skicka intyg', status: 'ACTIVE' },
      errandVersion: 4,
    });
    showErrand();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:customer_actions.new' }));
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
    expect(screen.queryByRole('button', { name: 'supporterrand:customer_actions.new' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:todos.more_choices' })).not.toBeInTheDocument();
  });
});
