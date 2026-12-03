import { getSupportErrandCount } from '@services/supportmanagement/errand-count-service';
import { emptyUser } from '@services/user-service/defaults';
import { useUiStore, useUserStore } from '@stores/index';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useErrandCounts } from './use-errand-counts';

vi.mock(import('@services/supportmanagement/errand-count-service'), async (importOriginal) => ({
  ...(await importOriginal()),
  getSupportErrandCount: vi.fn(),
}));

const mockedCount = vi.mocked(getSupportErrandCount);
const handler = { ...emptyUser, username: 'anna01', permissions: { canEditSupportManagement: true } };

describe('useErrandCounts', () => {
  beforeEach(() => {
    mockedCount.mockReset().mockResolvedValue(4);
    useUserStore.getState().setUser(handler);
  });

  afterEach(() => {
    vi.useRealTimers();
    useUserStore.getState().reset();
    useUiStore.setState({ errandCounts: {} });
  });

  it('counts all my errands, all errands and every status group', async () => {
    const { result } = renderHook(() => useErrandCounts());

    await waitFor(() => {
      expect(result.current).toEqual({ mine: 4, all: 4, new: 4, ongoing: 4, suspended: 4, closed: 4 });
    });
    expect(mockedCount).toHaveBeenCalledWith({ assignee: 'anna01' });
    expect(mockedCount).toHaveBeenCalledWith({});
    expect(mockedCount).toHaveBeenCalledWith({ status: ['ONGOING', 'PENDING'] });
    expect(mockedCount).toHaveBeenCalledWith({ status: ['SOLVED'] });
  });

  it('gives null for a count that fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedCount.mockImplementation(({ status }) =>
      status?.includes('SOLVED') ? Promise.reject(new Error('down')) : Promise.resolve(1)
    );
    const { result } = renderHook(() => useErrandCounts());

    await waitFor(() => {
      expect(result.current.closed).toBeNull();
    });
    expect(result.current.new).toBe(1);
  });

  it('keeps the counts when remounted, as on a page change', async () => {
    const first = renderHook(() => useErrandCounts());
    await waitFor(() => {
      expect(first.result.current.all).toBe(4);
    });
    first.unmount();

    const { result } = renderHook(() => useErrandCounts());

    expect(result.current.all).toBe(4);
  });

  it('polls every minute', async () => {
    vi.useFakeTimers();
    renderHook(() => useErrandCounts());
    expect(mockedCount).toHaveBeenCalledTimes(6);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(mockedCount).toHaveBeenCalledTimes(12);
  });

  it('fetches nothing without the handler permission', () => {
    useUserStore.getState().setUser({ ...handler, permissions: { canEditSupportManagement: false } });
    renderHook(() => useErrandCounts());

    expect(mockedCount).not.toHaveBeenCalled();
  });
});
