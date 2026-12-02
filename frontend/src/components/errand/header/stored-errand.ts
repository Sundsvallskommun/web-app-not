import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';

/** An errand SupportManagement has stored, so it has an id to save changes against. */
export type StoredErrand = EnrichedSupportErrand & { id: string };

export const isStoredErrand = (errand: EnrichedSupportErrand | undefined): errand is StoredErrand => !!errand?.id;
