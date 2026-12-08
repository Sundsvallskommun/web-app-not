import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSaveErrand } from './use-save-errand';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));

const mockedUpdate = vi.mocked(updateSupportErrand);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, status: 'ONGOING' };
const messages = { failure: 'failed' };
const otherErrand = { id: 'e1c0c1f4-5b8e-4a55-9d36-0f6a1f0f3c11', version: 1, status: 'NEW' };

const conflict = () =>
  new AxiosError('conflict', AxiosError.ERR_BAD_REQUEST, undefined, undefined, {
    status: 409,
    statusText: 'Conflict',
    data: undefined,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

/** Starts a save of `errand` that is still on its way when the handler opens the other errand. */
const saveThenOpenOther = async (finish: (respond: (saved: typeof errand) => void, refuse: () => void) => void) => {
  let respond: (saved: typeof errand) => void = () => undefined;
  let refuse: () => void = () => undefined;
  mockedUpdate.mockImplementationOnce(
    () =>
      new Promise((resolve, reject) => {
        respond = resolve;
        refuse = () => {
          reject(conflict());
        };
      })
  );
  const { result } = renderHook(() => useSaveErrand());
  let saving: Promise<unknown> = Promise.resolve();
  act(() => {
    saving = result.current.save(errand, { title: 'on the way out' }, messages);
  });
  await vi.waitFor(() => {
    expect(mockedUpdate).toHaveBeenCalledTimes(1);
  });
  useErrandStore.getState().setErrand(otherErrand);
  await act(async () => {
    finish(respond, refuse);
    await saving;
  });
};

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

  it('keeps the errand the handler opened when a save of the one they left finishes after it', async () => {
    await saveThenOpenOther((respond) => {
      respond({ ...errand, version: 4 });
    });

    expect(useErrandStore.getState().errand).toEqual(otherErrand);
  });

  it('does not mark the errand the handler opened stale when a save of the one they left is refused', async () => {
    await saveThenOpenOther((_respond, refuse) => {
      refuse();
    });

    expect(useErrandStore.getState()).toMatchObject({ errand: otherErrand, stale: false });
  });

  it('marks the open errand stale when its save is refused as a conflict', async () => {
    mockedUpdate.mockRejectedValueOnce(conflict());
    const { result } = renderHook(() => useSaveErrand());

    await act(async () => {
      expect(await result.current.save(errand, { title: 'theirs first' }, messages)).toBe('conflict');
    });
    expect(useErrandStore.getState().stale).toBe(true);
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
