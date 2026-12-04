import { SupportFacilitiesApiResponse, SupportFacility } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Fetches the errand's facilities (properties). */
export const getSupportFacilities = (errandId: string): Promise<SupportFacility[]> =>
  apiService
    .get<SupportFacilitiesApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}/facilities`)
    .then((res) => res.data.data);
