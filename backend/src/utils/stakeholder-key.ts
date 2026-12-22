import { createHash } from 'node:crypto';

import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';

/** Hex characters kept of the SHA-256: a key only tells apart the stakeholders of one errand. */
const KEY_LENGTH = 16;

/** A stakeholder key as it is sent: the first KEY_LENGTH hex characters of a SHA-256. */
export const STAKEHOLDER_KEY_PATTERN = new RegExp(`^[0-9a-f]{${String(KEY_LENGTH)}}$`);

/**
 * The value as text that is the same however SupportManagement orders it: object keys are sorted, and lists are sorted
 * too, as nothing promises the order of contact channels, parameters or their values between reads.
 */
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(canonical).sort().join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, entry]) => entry !== undefined && entry !== null)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonical(entry)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
};

/**
 * Identifies a stakeholder across reads of its errand. SupportManagement gives stakeholders no id, and orders them only by
 * externalId, so those without one (or two roles of the same party) can change places between reads: their positions
 * cannot pick them. The key is made from the stakeholder as SupportManagement stores it, so the client's read and the
 * backend's own read give the same key, and changing the stakeholder changes it. Identical stakeholders share a key.
 * Unlike Draken's internalId, a uuid made on each read, it is the same on every read.
 */
export const stakeholderKey = (stakeholder: Stakeholder): string =>
  createHash('sha256').update(canonical(stakeholder)).digest('hex').slice(0, KEY_LENGTH);

/** Adds its key to each stakeholder; done before the stakeholders get anything SupportManagement does not store. */
export const withStakeholderKeys = <ErrandType extends { stakeholders?: Stakeholder[] }>({
  stakeholders,
  ...errand
}: ErrandType): Omit<ErrandType, 'stakeholders'> & { stakeholders?: (Stakeholder & { stakeholderKey: string })[] } => ({
  ...errand,
  ...(stakeholders && { stakeholders: stakeholders.map(stakeholder => ({ ...stakeholder, stakeholderKey: stakeholderKey(stakeholder) })) }),
});
