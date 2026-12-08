import { isUUID } from 'class-validator';

import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getPersonNumber } from '@/services/citizen/citizen.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { logger } from '@/utils/logger';

import { ORGANIZATION_ID_TYPE, ORGANIZATION_NUMBER_KEY } from './organization-number-parameters';

/** Stakeholder types whose externalId is a Citizen party id. */
const PERSON_ID_TYPES = new Set(['PRIVATE', 'EMPLOYEE']);

type StakeholderWithNumbers = Stakeholder & { personNumber?: string; organizationNumber?: string };

const partyIdOf = ({ externalId }: Stakeholder): string | undefined => (externalId && isUUID(externalId) ? externalId : undefined);

/** A failed lookup is logged, and the stakeholder is shown without its number: the errand can still be opened. */
const loggingFailure = (lookup: Promise<string | undefined>, number: string, partyId: string): Promise<string | undefined> =>
  lookup.catch((error: unknown) => {
    logger.error(`Could not look up the ${number} of party ${partyId}, shown without it: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  });

const withPersonNumber = async (apiService: ApiService, stakeholder: Stakeholder, partyId: string, user: User): Promise<StakeholderWithNumbers> => {
  const personNumber = await loggingFailure(getPersonNumber(apiService, partyId, user), 'personal number', partyId);
  return personNumber ? { ...stakeholder, personNumber } : stakeholder;
};

/**
 * A company's organization number is saved as a parameter. A sole trader's is the owner's personal number, so only its
 * party id is saved and the number is looked up.
 */
const withOrganizationNumber = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<StakeholderWithNumbers> => {
  const saved = stakeholder.parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY)?.values?.[0];
  const partyId = partyIdOf(stakeholder);
  const organizationNumber =
    saved ?? (partyId ? await loggingFailure(getOrganizationNumber(apiService, partyId, user), 'organization number', partyId) : undefined);
  return organizationNumber ? { ...stakeholder, organizationNumber } : stakeholder;
};

const withNumbers = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<StakeholderWithNumbers> => {
  const type = stakeholder.externalIdType ?? '';
  if (type === ORGANIZATION_ID_TYPE) {
    return withOrganizationNumber(apiService, stakeholder, user);
  }
  const partyId = partyIdOf(stakeholder);
  return partyId && PERSON_ID_TYPES.has(type) ? withPersonNumber(apiService, stakeholder, partyId, user) : stakeholder;
};

/**
 * Adds personal numbers to the errand's person stakeholders and organization numbers to its organization stakeholders.
 * A failed lookup is logged and leaves that stakeholder as it is.
 */
export const withStakeholderNumbers = async <ErrandType extends { stakeholders?: Stakeholder[] }>(
  apiService: ApiService,
  errand: ErrandType,
  user: User,
): Promise<ErrandType & { stakeholders?: StakeholderWithNumbers[] }> => {
  if (!errand.stakeholders?.length) {
    return errand;
  }
  const stakeholders = await Promise.all(errand.stakeholders.map(stakeholder => withNumbers(apiService, stakeholder, user)));
  return { ...errand, stakeholders };
};
