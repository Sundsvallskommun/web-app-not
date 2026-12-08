import { legalEntityPath } from '@/config/legal-entity';
import { LegalEntity2, OrganizationEngagements, PersonEngagement } from '@/data-contracts/legalentity/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { isUpstreamStatus } from '@/utils/upstream-status';
import { formatOrgNr, OrgNumberFormat } from '@/utils/util';

/**
 * The party id of the company with this organization number, or undefined when LegalEntity knows of none. LegalEntity
 * also finds a sole trader by its organization number, which is the owner's personal number, so the url is masked in logs.
 */
export const getPartyIdByOrganizationNumber = async (apiService: ApiService, organizationNumber: string, user: User): Promise<string | undefined> => {
  const digits = organizationNumber.replace(/\D/g, '').slice(-10);
  const res = await apiService
    .get<unknown>({ url: legalEntityPath(digits, 'guid'), logUrl: legalEntityPath('***', 'guid'), sentBy: user })
    .catch((error: unknown) => {
      if (isUpstreamStatus(error, 404)) {
        return { data: undefined };
      }
      throw error;
    });
  return typeof res.data === 'string' && res.data ? res.data : undefined;
};

/** Ten digits, as LegalEntity sends it. */
const ORGANIZATION_NUMBER = /^\d{10}$/;

/**
 * The organization number of the company with this party id, or undefined when LegalEntity knows of none. It is sent
 * as plain text, which is read as text: parsed as JSON, the bare digits would become a number.
 */
export const getOrganizationNumber = async (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> => {
  const url = legalEntityPath(partyId, 'organizationnumber');
  const res = await apiService.get<unknown>({ url, responseType: 'text', sentBy: user }).catch((error: unknown) => {
    if (isUpstreamStatus(error, 404)) {
      return { data: undefined };
    }
    throw error;
  });
  if (res.data === undefined) {
    return undefined;
  }
  // The number is left out of the message: a sole trader's is a personal number.
  if (typeof res.data !== 'string' || !ORGANIZATION_NUMBER.test(res.data)) {
    throw new HttpException(502, `LegalEntity sent an organization number that is not ten digits, for party ${partyId}`);
  }
  return res.data;
};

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
