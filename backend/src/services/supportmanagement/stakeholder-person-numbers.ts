import { isUUID } from 'class-validator';

import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getPersonNumber } from '@/services/citizen/citizen.service';

/** Stakeholder types whose externalId is a Citizen party id. */
const PERSON_ID_TYPES = new Set(['PRIVATE', 'EMPLOYEE']);

type StakeholderWithPersonNumber = Stakeholder & { personNumber?: string };

const withPersonNumber = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<StakeholderWithPersonNumber> => {
  const partyId = stakeholder.externalId;
  if (!partyId || !isUUID(partyId) || !PERSON_ID_TYPES.has(stakeholder.externalIdType ?? '')) {
    return stakeholder;
  }
  const personNumber = await getPersonNumber(apiService, partyId, user).catch(() => undefined);
  return personNumber ? { ...stakeholder, personNumber } : stakeholder;
};

/** Adds personal numbers to the errand's person stakeholders. A failed lookup leaves that stakeholder as it is. */
export const withStakeholderPersonNumbers = async <ErrandType extends { stakeholders?: Stakeholder[] }>(
  apiService: ApiService,
  errand: ErrandType,
  user: User,
): Promise<ErrandType & { stakeholders?: StakeholderWithPersonNumber[] }> => {
  if (!errand.stakeholders?.length) {
    return errand;
  }
  const stakeholders = await Promise.all(errand.stakeholders.map(stakeholder => withPersonNumber(apiService, stakeholder, user)));
  return { ...errand, stakeholders };
};
