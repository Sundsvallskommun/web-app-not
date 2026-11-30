import { CitizenExtended } from '@/data-contracts/citizen/data-contracts';
import { PersonSearchResult } from '@/responses/citizen/person-search-result.response';

import { isProtectedIdentity } from './protected-identity';

/** A protected address never leaves the BFF, so it can neither be shown nor saved on an errand. */
export const toPersonSearchResult = (partyId: string, citizen: CitizenExtended): PersonSearchResult => {
  const protectedIdentity = isProtectedIdentity(citizen);
  return {
    partyId,
    givenname: citizen.givenname,
    lastname: citizen.lastname,
    protectedIdentity,
    addresses: protectedIdentity ? [] : (citizen.addresses ?? []),
  };
};
