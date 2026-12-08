import { isUUID } from 'class-validator';

import { SupportStakeholderInput } from '@/dtos/supportmanagement/support-stakeholder.input';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { luhnCheck } from '@/utils/util';

/** The stakeholder type whose externalId is a LegalEntity party id. */
export const ORGANIZATION_ID_TYPE = 'COMPANY';
export const ORGANIZATION_NUMBER_KEY = 'organizationNumber';

/** A third digit of 0 or 1 makes it a personal number: a sole trader's organization number is the owner's. */
const isPersonNumber = (digits: string): boolean => Number(digits[2]) < 2;

/** A company's own organization number: ten digits with a valid check digit, and not a personal number. */
const isCompanyNumber = (value: string | undefined): boolean => !!value && /^\d{10}$/.test(value) && luhnCheck(value) && !isPersonNumber(value);

const withOrganizationNumberParameter = async (
  apiService: ApiService,
  stakeholder: SupportStakeholderInput,
  user: User,
): Promise<SupportStakeholderInput> => {
  const partyId = stakeholder.externalId;
  if (stakeholder.externalIdType !== ORGANIZATION_ID_TYPE || !partyId || !isUUID(partyId)) {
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
  stakeholder.parameters = isPersonNumber(organizationNumber)
    ? others
    : [...others, { key: ORGANIZATION_NUMBER_KEY, displayName: 'Organisationsnummer', values: [organizationNumber] }];
  return stakeholder;
};

/**
 * Gives every COMPANY stakeholder its organizationNumber parameter. One already sent is kept when it is a company's own
 * organization number, as when a saved stakeholder is sent back; otherwise the number is looked up in LegalEntity by
 * party id. A sole trader's number is the owner's personal number, so it is never saved. The stakeholders are changed
 * in place, like the request body they come from.
 */
export const withOrganizationNumberParameters = (
  apiService: ApiService,
  stakeholders: SupportStakeholderInput[],
  user: User,
): Promise<SupportStakeholderInput[]> => Promise.all(stakeholders.map(stakeholder => withOrganizationNumberParameter(apiService, stakeholder, user)));
