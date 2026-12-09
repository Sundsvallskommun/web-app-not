import { EnrichedSupportStakeholder, SupportStakeholderInput } from '@data-contracts/backend/data-contracts';

/**
 * A stakeholder as it is sent to be saved. Only the fields the BFF takes are picked, since it refuses anything it does
 * not know, such as the parameters' versions. A personal or organization number is looked up by the BFF on every read,
 * for display, and never sent: only the party id is saved.
 */
export const toStakeholderInput = ({
  externalId,
  externalIdType,
  role,
  organizationName,
  firstName,
  lastName,
  careOf,
  address,
  zipCode,
  city,
  country,
  contactChannels,
  parameters,
}: EnrichedSupportStakeholder): SupportStakeholderInput => ({
  externalId,
  externalIdType,
  role,
  organizationName,
  firstName,
  lastName,
  careOf,
  address,
  zipCode,
  city,
  country,
  contactChannels: contactChannels?.map(({ type, value }) => ({ type, value })),
  parameters: parameters?.map(({ key, displayName, group, values }) => ({ key, displayName, group, values })),
});
