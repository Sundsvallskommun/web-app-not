import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';

const PRIMARY_ROLE = 'PRIMARY';
const ORGANIZATION_NUMBER_KEY = 'organizationNumber';

const joinPresent = (parts: (string | undefined)[], separator: string): string =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(separator);

export const isPrimary = ({ role }: EnrichedSupportStakeholder): boolean => role === PRIMARY_ROLE;

/** The organization's name, or else the person's; empty when neither is known. */
export const stakeholderName = ({ organizationName, firstName, lastName }: EnrichedSupportStakeholder): string =>
  joinPresent([organizationName], '') || joinPresent([firstName, lastName], ' ');

/** The organization or person number, when known. */
export const stakeholderNumber = ({ parameters, personNumber }: EnrichedSupportStakeholder): string | undefined =>
  parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY)?.values?.[0] ?? personNumber;

export const stakeholderAddress = ({ careOf, address, zipCode, city }: EnrichedSupportStakeholder): string =>
  joinPresent([careOf, address, joinPresent([zipCode, city], ' ')], ', ');

export const stakeholderContact = ({ contactChannels }: EnrichedSupportStakeholder): string =>
  joinPresent(contactChannels?.map(({ value }) => value) ?? [], ' · ');
