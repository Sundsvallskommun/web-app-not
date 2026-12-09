import {
  LegalEntityProfile,
  LegalEntityProfileApiResponse,
  OrganizationNumberDto,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Looks a company up by organization number, or a sole trader by the owner's personal number. */
export const searchOrganization = (organizationNumber: string): Promise<LegalEntityProfile> =>
  apiService
    .post<LegalEntityProfileApiResponse>('legalentity/search', { organizationNumber } satisfies OrganizationNumberDto)
    .then((res) => res.data.data);
