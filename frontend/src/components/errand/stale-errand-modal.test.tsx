import { getSupportErrandById } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandLoader from './errand-loader.component';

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
});
