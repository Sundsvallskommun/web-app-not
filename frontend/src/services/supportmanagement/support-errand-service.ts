import { EnrichedSupportErrand, EnrichedSupportErrandApiResponse } from '@data-contracts/backend/data-contracts';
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
