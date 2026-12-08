import { EnrichedSupportStakeholder, SupportStakeholderInput } from '@data-contracts/backend/data-contracts';

/**
 * A stakeholder as it is saved. Only the saved fields are picked: the person and organization numbers the BFF adds
 * are for display and must never be saved (a sole trader's organization number is a personal number), and the BFF
 * refuses anything it does not know, such as the parameters' versions.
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
