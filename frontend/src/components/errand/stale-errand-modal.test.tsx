import { getSupportErrandById } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandLoader from './errand-loader.component';

// The errand view guards leaving it, which needs the App Router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

interface EditorProps {
  value: { markup: string };
  onChange: (event: { target: { value: { markup: string } } }) => void;
  onTextChange: (delta: unknown, previous: unknown, source: string) => void;
}

// Stands in for the Quill editor, as a plain text field.
vi.mock('next/dynamic', () => ({
  default: () => {
    const Editor = ({ value, onChange, onTextChange }: EditorProps) => (
      <textarea
        value={value.markup}
        onChange={(event) => {
          onChange({ target: { value: { markup: event.target.value } } });
          onTextChange(undefined, undefined, 'user');
        }}
      />
    );
    return Editor;
  },
}));

vi.mock('@services/supportmanagement/support-facility-service', () => ({
  getSupportFacilities: vi.fn().mockResolvedValue([]),
}));

vi.mock('@services/supportmanagement/support-errand-service', () => ({
  getSupportErrandByNumber: vi.fn().mockResolvedValue({
    id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
    version: 3,
    errandNumber: 'NOT-26120001',
    title: 'Ett ärende',
  }),
  getSupportErrandById: vi.fn(),
}));

const mockedGetById = vi.mocked(getSupportErrandById);

describe('a stale errand', () => {
  beforeEach(() => {
    mockedGetById.mockReset();
    useErrandStore.getState().reset();
  });

  it('asks the handler to reload, and reading it again clears the staleness', async () => {
    mockedGetById.mockResolvedValue({
      id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
      version: 5,
      errandNumber: 'NOT-26120001',
      title: 'Ett ärende',
      status: 'ONGOING',
    });
    render(<ErrandLoader errandNumber="NOT-26120001" />);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('dialog', { name: 'supporterrand:stale.title' })).not.toBeInTheDocument();

    useErrandStore.getState().markStale();
    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:stale.reload' }));

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(false);
    });
    expect(mockedGetById).toHaveBeenCalledWith('3f0e57b2-2876-4cb8-aa71-537b5805be27');
    expect(useErrandStore.getState().errand?.version).toBe(5);
    expect(screen.queryByRole('dialog', { name: 'supporterrand:stale.title' })).not.toBeInTheDocument();
  });

  it('drops unsaved edits on reload, so they do not hide what someone else changed', async () => {
    mockedGetById.mockResolvedValue({
      id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
      version: 5,
      errandNumber: 'NOT-26120001',
      description: 'theirs',
    });
    render(<ErrandLoader errandNumber="NOT-26120001" />);
    const description = async () =>
      within(await screen.findByRole('group', { name: /^supporterrand:details.description/ })).getByRole('textbox');
    fireEvent.change(await description(), { target: { value: 'mine' } });
    expect(await description()).toHaveValue('mine');

    useErrandStore.getState().markStale();
    fireEvent.click(await screen.findByRole('button', { name: 'supporterrand:stale.reload' }));

    await waitFor(async () => {
      expect(await description()).toHaveValue('theirs');
    });
  });
});
