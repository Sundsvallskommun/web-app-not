import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';

/** An errand SupportManagement has stored: it has an id to save against, and the version it was read at. */
export type StoredErrand = EnrichedSupportErrand & { id: string; version: number };

export const isStoredErrand = (errand: EnrichedSupportErrand | undefined): errand is StoredErrand =>
  !!errand?.id && typeof errand.version === 'number';
