import { legalEntityPath } from '@/config/legal-entity';
import { LegalEntity2, OrganizationEngagements, PersonEngagement } from '@/data-contracts/legalentity/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { isUpstreamStatus } from '@/utils/upstream-status';
import { formatOrgNr, OrgNumberFormat } from '@/utils/util';

export const getLegalEntity = async (apiService: ApiService, partyId: string, user: User): Promise<LegalEntity2> => {
  const res = await apiService.get<LegalEntity2>({ url: legalEntityPath(partyId), sentBy: user });
  return res.data;
};

/**
 * The people engaged in the company with this party id. LegalEntity looks engagements up by organization number,
 * so the company is fetched first; one without a valid organization number has no engagements.
 */
export const getOrganizationEngagements = async (apiService: ApiService, partyId: string, user: User): Promise<OrganizationEngagements> => {
  const { organizationNumber } = await getLegalEntity(apiService, partyId, user);
  const digits = organizationNumber ? formatOrgNr(organizationNumber, OrgNumberFormat.NODASH) : undefined;
  if (!digits) {
    return { engagements: [] };
  }

  const res = await apiService.get<OrganizationEngagements>({ url: legalEntityPath('engagements', 'organization', digits), sentBy: user });
  return res.data;
};

/**
 * The companies the person with this personal number is engaged in. LegalEntity takes the personal number only in
 * the path, so a masked url is logged instead, and it answers 400/404 for a person it has nothing on.
 */
export const getPersonEngagements = async (apiService: ApiService, personNumber: string, user: User): Promise<PersonEngagement[]> => {
  const digits = personNumber.replace(/\D/g, '');
  if (!digits) {
    return [];
  }

  const res = await apiService
    .get<PersonEngagement[] | null>({
      url: legalEntityPath('engagements', 'person', digits),
      logUrl: legalEntityPath('engagements', 'person', '***'),
      sentBy: user,
    })
    .catch((error: unknown) => {
      if (isUpstreamStatus(error, 400, 404)) {
        return { data: [] };
      }
      throw error;
    });
  return res.data ?? [];
};
