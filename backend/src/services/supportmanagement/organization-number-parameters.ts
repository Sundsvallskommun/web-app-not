import { isUUID } from 'class-validator';

import { SupportStakeholderInput } from '@/dtos/supportmanagement/support-stakeholder.input';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { isPersonNumber } from '@/utils/person-number';
import { luhnCheck } from '@/utils/util';

/** The stakeholder types whose externalId is a LegalEntity party id. */
const ORGANIZATION_ID_TYPES = new Set(['COMPANY', 'ENTERPRISE']);
export const ORGANIZATION_NUMBER_KEY = 'organizationNumber';

export const isOrganizationIdType = (externalIdType: string | undefined): boolean => !!externalIdType && ORGANIZATION_ID_TYPES.has(externalIdType);

/** A company's own organization number: ten digits with a valid check digit, and not a personal number. */
const isCompanyNumber = (value: string | undefined): boolean => !!value && /^\d{10}$/.test(value) && luhnCheck(value) && !isPersonNumber(value);

const withOrganizationNumberParameter = async (
  apiService: ApiService,
  stakeholder: SupportStakeholderInput,
  user: User,
): Promise<SupportStakeholderInput> => {
  const partyId = stakeholder.externalId;
  if (!isOrganizationIdType(stakeholder.externalIdType) || !partyId || !isUUID(partyId)) {
    return stakeholder;
  }
  const sent = stakeholder.parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY)?.values?.[0];
  if (isCompanyNumber(sent)) {
    return stakeholder;
  }
  const organizationNumber = await getOrganizationNumber(apiService, partyId, user);
  // A party LegalEntity does not know of is left as it was sent.
  if (!organizationNumber) {
    return stakeholder;
  }
  const others = (stakeholder.parameters ?? []).filter(({ key }) => key !== ORGANIZATION_NUMBER_KEY);
  // Only a company's own number is saved: never a sole trader's, which is a personal number.
  stakeholder.parameters = isCompanyNumber(organizationNumber)
    ? [...others, { key: ORGANIZATION_NUMBER_KEY, displayName: 'Organisationsnummer', values: [organizationNumber] }]
    : others;
  return stakeholder;
};

/**
 * Gives every COMPANY or ENTERPRISE stakeholder its organizationNumber parameter. One already sent is kept when it is a company's own
 * organization number, as when a saved stakeholder is sent back; otherwise the number is looked up in LegalEntity by
 * party id. A sole trader's number is the owner's personal number, so it is never saved. The stakeholders are changed
 * in place, like the request body they come from.
 */
export const withOrganizationNumberParameters = (
  apiService: ApiService,
  stakeholders: SupportStakeholderInput[],
  user: User,
): Promise<SupportStakeholderInput[]> => Promise.all(stakeholders.map(stakeholder => withOrganizationNumberParameter(apiService, stakeholder, user)));
