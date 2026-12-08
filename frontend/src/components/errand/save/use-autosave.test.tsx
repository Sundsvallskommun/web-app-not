import { SupportErrandLabel } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useController } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from './stored-errand';
import { useAutosave } from './use-autosave';

vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));

const mockedUpdate = vi.mocked(updateSupportErrand);
const DELAY = 500;

const errand: StoredErrand = {
  id: '3f0e57b2-2876-4cb8-aa71-537b5805be27',
  version: 3,
  status: 'ONGOING',
  labels: [{ id: 'saved' }],
};

/** Labels are ready to save unless one is called 'partial'. */
const Labels = () => {
  const { field } = useController<ErrandFormValues, 'labels'>({ name: 'labels' });
  useAutosave('labels', {
    delay: DELAY,
    ready: (labels) => labels.every(({ id }) => id !== 'partial'),
  });
  const pick = (id: string) => {
    field.onChange([{ id }]);
  };
  return (
    <>
      {['first', 'second', 'partial'].map((id) => (
        <button
          key={id}
          onClick={() => {
            pick(id);
          }}
        >
          {id}
        </button>
      ))}
    </>
  );
};

const renderAutosave = (shown: StoredErrand = errand) => {
  useErrandStore.getState().setErrand(shown);
  return render(
    <ErrandForm errand={shown}>
      <Labels />
    </ErrandForm>
  );
};

const rest = async (ms = DELAY) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const savedAs = (version: number, labels: SupportErrandLabel[]) => ({ ...errand, version, labels });

describe('useAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockedUpdate.mockReset();
    useErrandStore.getState().reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves a change once it has rested, and only once', async () => {
    mockedUpdate.mockResolvedValue(savedAs(4, [{ id: 'first' }]));
    renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    await rest(DELAY - 1);
    expect(mockedUpdate).not.toHaveBeenCalled();
    await rest(1);
    await rest();

    expect(mockedUpdate).toHaveBeenCalledTimes(1);
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { labels: [{ id: 'first' }] });
  });

  it('waits for a change that is not ready to save', async () => {
    renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'partial' }));
    await rest();

    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('saves again a change made while the last one was being saved, against the new version', async () => {
    let finishFirst: (saved: StoredErrand) => void = () => undefined;
    mockedUpdate
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce(savedAs(5, [{ id: 'second' }]));
    renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    await rest();
    fireEvent.click(screen.getByRole('button', { name: 'second' }));
    await rest();
    await act(async () => {
      finishFirst(savedAs(4, [{ id: 'first' }]));
      await vi.runAllTimersAsync();
    });

    expect(mockedUpdate).toHaveBeenCalledTimes(2);
    expect(mockedUpdate).toHaveBeenLastCalledWith(errand.id, 4, { labels: [{ id: 'second' }] });
  });

  it('saves nothing on a closed errand', async () => {
    renderAutosave({ ...errand, status: 'SOLVED' });

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    await rest();

    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('sends a resting change at once when the errand is left, instead of dropping it', async () => {
    mockedUpdate.mockResolvedValue(savedAs(4, [{ id: 'first' }]));
    const { unmount } = renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    await rest(DELAY - 1);
    unmount();
    await rest(0);

    expect(mockedUpdate).toHaveBeenCalledTimes(1);
    expect(mockedUpdate).toHaveBeenCalledWith(errand.id, 3, { labels: [{ id: 'first' }] });
  });

  it('never saves a change made before the errand went stale, not even once it is reloaded or left', async () => {
    const { unmount } = renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    act(() => {
      useErrandStore.getState().markStale();
    });
    act(() => {
      useErrandStore.getState().setErrand(savedAs(7, [{ id: 'theirs' }]));
    });
    await rest();
    unmount();
    await rest(0);

    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('does not send a change again when the errand is left after it was sent', async () => {
    mockedUpdate.mockResolvedValue(savedAs(4, [{ id: 'first' }]));
    const { unmount } = renderAutosave();

    fireEvent.click(screen.getByRole('button', { name: 'first' }));
    await rest();
    unmount();
    await rest(0);

    expect(mockedUpdate).toHaveBeenCalledTimes(1);
  });
});
