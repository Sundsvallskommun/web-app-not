import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';

export const PRIMARY_ROLE = 'PRIMARY';
export const CONTACT_ROLE = 'CONTACT';

const joinPresent = (parts: (string | undefined)[], separator: string): string =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(separator);

/** Draken saves contact channel types as `Email` and `Phone`, NOT as `EMAIL` and `PHONE`. */
export const isContactType = (type: string | undefined, wanted: string): boolean => type?.toUpperCase() === wanted;

export const isPrimary = ({ role }: EnrichedSupportStakeholder): boolean => role === PRIMARY_ROLE;

export const hasParty = (stakeholders: EnrichedSupportStakeholder[], partyId: string): boolean =>
  stakeholders.some(({ externalId }) => externalId === partyId);

/** The organization's name, or else the person's; empty when neither is known. */
export const stakeholderName = ({ organizationName, firstName, lastName }: EnrichedSupportStakeholder): string =>
  joinPresent([organizationName], '') || joinPresent([firstName, lastName], ' ');

/** The organization or person number, as the BFF adds it, when known. */
export const stakeholderNumber = ({
  organizationNumber,
  personNumber,
}: EnrichedSupportStakeholder): string | undefined => organizationNumber ?? personNumber;

export const stakeholderAddress = ({ careOf, address, zipCode, city }: EnrichedSupportStakeholder): string =>
  joinPresent([careOf, address, joinPresent([zipCode, city], ' ')], ', ');

export const stakeholderContact = ({ contactChannels }: EnrichedSupportStakeholder): string =>
  joinPresent(contactChannels?.map(({ value }) => value) ?? [], ' · ');
