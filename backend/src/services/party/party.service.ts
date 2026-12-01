import { partyPath } from '@/config/party';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { isUpstreamStatus } from '@/utils/upstream-status';
import { formatOrgNr, OrgNumberFormat } from '@/utils/util';

/** The party id of the company with this organization number, or undefined when Party knows of none. */
export const getPartyIdByOrganizationNumber = async (apiService: ApiService, organizationNumber: string, user: User): Promise<string | undefined> => {
  const digits = formatOrgNr(organizationNumber, OrgNumberFormat.NODASH);
  if (!digits) {
    return undefined;
  }

  const res = await apiService.get<unknown>({ url: partyPath('ENTERPRISE', digits, 'partyId'), sentBy: user }).catch((error: unknown) => {
    if (isUpstreamStatus(error, 404)) {
      return { data: undefined };
    }
    throw error;
  });
  return typeof res.data === 'string' && res.data ? res.data : undefined;
};
