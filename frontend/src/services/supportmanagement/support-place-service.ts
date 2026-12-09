import { SupportPlace, SupportPlacesApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Fetches the errand's places. */
export const getSupportPlaces = (errandId: string): Promise<SupportPlace[]> =>
  apiService
    .get<SupportPlacesApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}/places`)
    .then((res) => res.data.data);
