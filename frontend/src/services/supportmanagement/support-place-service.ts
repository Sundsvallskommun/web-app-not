import {
  EnrichedSupportErrand,
  EnrichedSupportErrandApiResponse,
  SupportPlace,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/**
 * Replaces the errand's places. `version` is the version of the errand the list is based on: if someone else has
 * changed the errand since, the save is refused with 412. Returns the errand as saved.
 */
export const saveSupportPlaces = (
  errandId: string,
  version: number,
  places: SupportPlace[]
): Promise<EnrichedSupportErrand> =>
  apiService
    .put<EnrichedSupportErrandApiResponse>(
      `supportmanagement/errands/${encodeURIComponent(errandId)}/places`,
      { places },
      { headers: { 'If-Match': `"${String(version)}"` } }
    )
    .then((res) => res.data.data);
