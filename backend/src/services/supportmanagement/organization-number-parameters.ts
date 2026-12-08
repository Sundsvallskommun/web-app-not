import { isUUID } from 'class-validator';

import { SupportStakeholderInput } from '@/dtos/supportmanagement/support-stakeholder.input';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { logger } from '@/utils/logger';
import { isPersonNumber } from '@/utils/person-number';
import { luhnCheck } from '@/utils/util';

/** The stakeholder types whose externalId is a LegalEntity party id. */
const ORGANIZATION_ID_TYPES = new Set(['COMPANY', 'ENTERPRISE']);
export const ORGANIZATION_NUMBER_KEY = 'organizationNumber';

export const isOrganizationIdType = (externalIdType: string | undefined): boolean => !!externalIdType && ORGANIZATION_ID_TYPES.has(externalIdType);

/** A company's own organization number: ten digits with a valid check digit, and not a personal number. */
export const isCompanyNumber = (value: string | undefined): value is string =>
  !!value && /^\d{10}$/.test(value) && luhnCheck(value) && !isPersonNumber(value);

type SavedStakeholder = Omit<SupportStakeholderInput, 'organizationNumber'>;

const organizationNumberParameterOf = ({ parameters }: SavedStakeholder) => parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY);

/** Whether the organizationNumber parameter holds a company's own number, and nothing else. */
const hasCompanyNumberParameter = (stakeholder: SavedStakeholder): boolean => {
  const values = organizationNumberParameterOf(stakeholder)?.values;
  return values?.length === 1 && isCompanyNumber(values[0]);
};

/** The stakeholder with this company number as its organizationNumber parameter, or with none for a sole trader. */
const withParameter = (stakeholder: SavedStakeholder, companyNumber: string | undefined): SavedStakeholder => {
  const others = (stakeholder.parameters ?? []).filter(({ key }) => key !== ORGANIZATION_NUMBER_KEY);
  return {
    ...stakeholder,
    parameters: companyNumber ? [...others, { key: ORGANIZATION_NUMBER_KEY, displayName: 'Organisationsnummer', values: [companyNumber] }] : others,
  };
};

/** The stakeholder as sent, less an organizationNumber parameter that is not a company's own number, such as a personal number. */
const asSent = (stakeholder: SavedStakeholder): SavedStakeholder =>
  organizationNumberParameterOf(stakeholder) && !hasCompanyNumberParameter(stakeholder) ? withParameter(stakeholder, undefined) : stakeholder;

/** The number in LegalEntity; a failed lookup is logged, and the stakeholder is saved without it. */
const lookedUpNumber = (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> =>
  getOrganizationNumber(apiService, partyId, user).catch((error: unknown) => {
    logger.error(
      `Could not look up the organization number of party ${partyId}, saved without it: ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  });

const withOrganizationNumberParameter = async (
  apiService: ApiService,
  { organizationNumber: shown, ...stakeholder }: SupportStakeholderInput,
  user: User,
): Promise<SavedStakeholder> => {
  const partyId = stakeholder.externalId;
  if (hasCompanyNumberParameter(stakeholder)) {
    return stakeholder;
  }
  if (!isOrganizationIdType(stakeholder.externalIdType) || !partyId || !isUUID(partyId)) {
    return asSent(stakeholder);
  }
  // The number the errand was read with tells a sole trader from a company, so no lookup is needed.
  const shownDigits = shown?.replace(/\D/g, '');
  if (shownDigits && isPersonNumber(shownDigits)) {
    return withParameter(stakeholder, undefined);
  }
  if (isCompanyNumber(shownDigits)) {
    return withParameter(stakeholder, shownDigits);
  }
  const organizationNumber = await lookedUpNumber(apiService, partyId, user);
  // A party LegalEntity does not know of, or a failed lookup, leaves the stakeholder as it was sent.
  if (!organizationNumber) {
    return asSent(stakeholder);
  }
  // Only a company's own number is saved: never a sole trader's, which is a personal number.
  return withParameter(stakeholder, isCompanyNumber(organizationNumber) ? organizationNumber : undefined);
};

/**
 * Gives every COMPANY or ENTERPRISE stakeholder its organizationNumber parameter, and drops the organizationNumber
 * sent back from the read, which is never saved. A company's own number already in the parameter is kept; a parameter
 * holding anything else, such as a personal number, is never saved. Otherwise
 * the number sent back tells a sole trader, whose number is the owner's personal number and never saved, from a
 * company, whose number is saved. Only when neither is known is the number looked up in LegalEntity by party id; a
 * failed lookup is logged and does not stop the save.
 */
export const withOrganizationNumberParameters = (
  apiService: ApiService,
  stakeholders: SupportStakeholderInput[],
  user: User,
): Promise<SavedStakeholder[]> => Promise.all(stakeholders.map(stakeholder => withOrganizationNumberParameter(apiService, stakeholder, user)));
