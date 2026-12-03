import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';

/** What kind of errand this is: its CATEGORY label, falling back to its title and then its number. */
export const errandTypeOf = (errand: EnrichedSupportErrand): string | undefined =>
  errand.labels?.find((label) => label.classification === 'CATEGORY')?.displayName ??
  errand.title ??
  errand.errandNumber;
