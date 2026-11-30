import { CitizenExtended } from '@/data-contracts/citizen/data-contracts';

const NOT_PROTECTED = new Set(['', 'N', 'NEJ', 'FALSE', '0']);

/**
 * Whether Citizen marks the person's data as protected (skyddade personuppgifter) in classified or
 * protectedNR. Their values are not specified, so anything but an explicit no counts as protected.
 */
export const isProtectedIdentity = (citizen: Pick<CitizenExtended, 'classified' | 'protectedNR'>): boolean =>
  [citizen.classified, citizen.protectedNR].some(value => !NOT_PROTECTED.has((value ?? '').trim().toUpperCase()));
