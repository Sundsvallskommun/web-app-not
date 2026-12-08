import { EnrichedSupportStakeholder, SupportStakeholderInput } from '@data-contracts/backend/data-contracts';

import { isCompany } from './stakeholder-draft';

/**
 * A stakeholder as it is sent to be saved. Only the fields the BFF takes are picked, since it refuses anything it does
 * not know, such as the parameters' versions. A person's personal number is for display and never sent. An
 * organization's number is sent back so the BFF can tell a sole trader from a company without asking LegalEntity; the
 * BFF never saves a sole trader's, which is the owner's personal number.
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
  organizationNumber,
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
  organizationNumber: isCompany({ externalIdType }) ? organizationNumber : undefined,
});
