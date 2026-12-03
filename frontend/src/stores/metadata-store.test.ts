import { beforeEach, describe, expect, it } from 'vitest';

import { useMetadataStore } from './metadata-store';

const storageKey = `${process.env.NEXT_PUBLIC_APP_NAME}-metadata-store`;

describe('useMetadataStore', () => {
  beforeEach(() => {
    useMetadataStore.getState().reset();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('stores the fetched metadata', () => {
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW' }] });

    expect(useMetadataStore.getState().supportMetadata).toEqual({ statuses: [{ name: 'NEW' }] });
  });

  it('clears the metadata on reset', () => {
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW' }] });
    useMetadataStore.getState().reset();

    expect(useMetadataStore.getState().supportMetadata).toBeUndefined();
  });

  it('persists to sessionStorage, not localStorage', () => {
    useMetadataStore.getState().setSupportMetadata({ statuses: [{ name: 'NEW' }] });

    expect(sessionStorage.getItem(storageKey)).toContain('"NEW"');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });
});
