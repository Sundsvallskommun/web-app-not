import { beforeEach, describe, expect, it } from 'vitest';

import { useErrandStore } from './errand-store';

const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', version: 3, status: 'ONGOING' };

describe('useErrandStore', () => {
  beforeEach(() => {
    useErrandStore.getState().reset();
  });

  it('forgets a failed save when an errand is read, so it does not show on another errand', () => {
    const { setErrand, beginSave, endSave } = useErrandStore.getState();
    setErrand(errand);
    beginSave();
    endSave(true);
    expect(useErrandStore.getState().saveFailed).toBe(true);

    setErrand({ ...errand, id: 'e1c0c1f4-5b8e-4a55-9d36-0f6a1f0f3c11' });

    expect(useErrandStore.getState().saveFailed).toBe(false);
  });

  it("holds the errand's measures as read again, keeping its version and whether it is stale", () => {
    const { setErrand, setMeasures, markStale } = useErrandStore.getState();
    setErrand(errand);
    markStale();
    const measures = [{ id: 'todo', type: 'INTERNAL', attachments: [] }];

    setMeasures(errand.id, measures);
    setMeasures('another-errand', []);

    expect(useErrandStore.getState().errand).toEqual({ ...errand, measures });
    expect(useErrandStore.getState().stale).toBe(true);
  });

  it('holds a read errand as no longer stale', () => {
    const { setErrand, markStale } = useErrandStore.getState();
    setErrand(errand);
    markStale();

    setErrand({ ...errand, version: 4 });

    expect(useErrandStore.getState().stale).toBe(false);
  });
});
