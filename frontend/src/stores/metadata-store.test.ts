import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMetadataStore } from './metadata-store';

describe('useMetadataStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useMetadataStore.getState().reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is stale until metadata has been fetched', () => {
    expect(useMetadataStore.getState().isStale()).toBe(true);

    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW' }] });

    expect(useMetadataStore.getState().isStale()).toBe(false);
    expect(useMetadataStore.getState().supportMetadata).toEqual({ statuses: [{ name: 'NEW' }] });
  });

  it('turns stale again after 30 minutes', () => {
    useMetadataStore.getState().setSupportMetadata({});

    vi.advanceTimersByTime(30 * 60 * 1000);
    expect(useMetadataStore.getState().isStale()).toBe(false);

    vi.advanceTimersByTime(1);
    expect(useMetadataStore.getState().isStale()).toBe(true);
  });
});
