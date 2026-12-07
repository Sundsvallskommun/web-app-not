import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSaveErrand } from './use-save-errand';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));

const mockedUpdate = vi.mocked(updateSupportErrand);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, status: 'ONGOING' };
const messages = { failure: 'failed' };

describe('useSaveErrand', () => {
  beforeEach(() => {
    mockedUpdate.mockReset();
    useErrandStore.getState().reset();
    useErrandStore.getState().setErrand(errand);
  });

  it('saves one at a time, each against the version the one before it left', async () => {
    let finishFirst: (saved: typeof errand) => void = () => undefined;
    mockedUpdate
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockImplementationOnce(() => Promise.resolve({ ...errand, version: 5 }));
    const { result } = renderHook(() => useSaveErrand());

    let saves: Promise<unknown>[] = [];
    act(() => {
      saves = [
        result.current.save(errand, { title: 'first' }, messages),
        result.current.save(errand, { title: 'second' }, messages),
      ];
    });
    await vi.waitFor(() => {
      expect(mockedUpdate).toHaveBeenCalledTimes(1);
    });
    expect(useErrandStore.getState().pendingSaves).toBe(2);

    await act(async () => {
      finishFirst({ ...errand, version: 4 });
      await Promise.all(saves);
    });

    expect(mockedUpdate).toHaveBeenNthCalledWith(1, errand.id, 3, { title: 'first' });
    expect(mockedUpdate).toHaveBeenNthCalledWith(2, errand.id, 4, { title: 'second' });
    expect(useErrandStore.getState()).toMatchObject({ errand: { version: 5 }, pendingSaves: 0, saveFailed: false });
  });

  it('sends nothing more once the errand is stale', async () => {
    useErrandStore.getState().markStale();
    const { result } = renderHook(() => useSaveErrand());

    await act(async () => {
      expect(await result.current.save(errand, { title: 'later' }, messages)).toBe('conflict');
    });
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('notes a failed save until one succeeds', async () => {
    mockedUpdate.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ ...errand, version: 4 });
    const { result } = renderHook(() => useSaveErrand());

    await act(async () => {
      expect(await result.current.save(errand, { title: 'one' }, messages)).toBe('failed');
    });
    expect(useErrandStore.getState().saveFailed).toBe(true);

    await act(async () => {
      expect(await result.current.save(errand, { title: 'two' }, messages)).toBe('saved');
    });
    expect(useErrandStore.getState().saveFailed).toBe(false);
  });
});
