import {
  EnrichedSupportErrand,
  EnrichedSupportErrandApiResponse,
  UpdateSupportErrandDto,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/**
 * Fetches an errand by its id (a UUID).
 * @public Not wired up yet; kept for upcoming views that only know the errand id.
 */
export const getSupportErrandById = (errandId: string): Promise<EnrichedSupportErrand> =>
  apiService
    .get<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}`)
    .then((res) => res.data.data);

/** Fetches an errand by its errand number, e.g. NOT-26115412. */
export const getSupportErrandByNumber = (errandNumber: string): Promise<EnrichedSupportErrand> =>
  apiService
    .get<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/errandnumber/${encodeURIComponent(errandNumber)}`)
    .then((res) => res.data.data);

/** Saves changes to an errand; send only the fields that change. Returns the errand as saved, enriched like a fetch. */
export const updateSupportErrand = (
  errandId: string,
  changes: UpdateSupportErrandDto
): Promise<EnrichedSupportErrand> =>
  apiService
    .patch<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}`, changes)
    .then((res) => res.data.data);
