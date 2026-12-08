import { isUUID } from 'class-validator';

import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getPersonNumber } from '@/services/citizen/citizen.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { logger } from '@/utils/logger';
import { isPersonNumber } from '@/utils/person-number';

import { isCompanyNumber, isOrganizationIdType, ORGANIZATION_NUMBER_KEY } from './organization-number-parameters';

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

/** Every personal number looked up is audited, with its outcome, as a search for one is. */
const withPersonNumber = async (apiService: ApiService, stakeholder: Stakeholder, partyId: string, user: User): Promise<StakeholderWithNumbers> => {
  const lookup = getPersonNumber(apiService, partyId, user).then(
    personNumber => {
      auditPersonLookup(user, personNumber ? 'found' : 'not found', partyId);
      return personNumber;
    },
    (error: unknown) => {
      auditPersonLookup(user, 'failed', partyId);
      throw error;
    },
  );
  const personNumber = await loggingFailure(lookup, 'personal number', partyId);
  return personNumber ? { ...stakeholder, personNumber } : stakeholder;
};

/**
 * A company's organization number is saved as a parameter. A sole trader's is the owner's personal number, so only its
 * party id is saved and the number is looked up. A saved parameter that is not a company's own number is never shown.
 */
const withOrganizationNumber = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<StakeholderWithNumbers> => {
  const saved = stakeholder.parameters?.find(({ key }) => key === ORGANIZATION_NUMBER_KEY)?.values?.[0];
  if (isCompanyNumber(saved)) {
    return { ...stakeholder, organizationNumber: saved };
  }
  const partyId = partyIdOf(stakeholder);
  const organizationNumber = partyId && (await loggingFailure(getOrganizationNumber(apiService, partyId, user), 'organization number', partyId));
  if (!organizationNumber) {
    return stakeholder;
  }
  // A sole trader's number is the owner's personal number: audited as any personal number looked up.
  if (isPersonNumber(organizationNumber)) {
    auditPersonLookup(user, 'found', partyId);
  }
  return { ...stakeholder, organizationNumber };
};

const withNumbers = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<StakeholderWithNumbers> => {
  if (isOrganizationIdType(stakeholder.externalIdType)) {
    return withOrganizationNumber(apiService, stakeholder, user);
  }
  const partyId = partyIdOf(stakeholder);
  return partyId && PERSON_ID_TYPES.has(stakeholder.externalIdType ?? '') ? withPersonNumber(apiService, stakeholder, partyId, user) : stakeholder;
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
