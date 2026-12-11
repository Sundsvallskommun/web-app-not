import {
  EnrichedSupportErrand,
  EnrichedSupportErrandApiResponse,
  NewSupportErrandDto,
  SupportErrand,
  SupportErrandApiResponse,
  UpdateSupportErrandDto,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Fetches an errand by its id (a UUID). */
export const getSupportErrandById = (errandId: string): Promise<EnrichedSupportErrand> =>
  apiService
    .get<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}`)
    .then((res) => res.data.data);

/** Fetches an errand by its errand number, e.g. NOT-26115412. */
export const getSupportErrandByNumber = (errandNumber: string): Promise<EnrichedSupportErrand> =>
  apiService
    .get<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/errandnumber/${encodeURIComponent(errandNumber)}`)
    .then((res) => res.data.data);

/** Registers a new errand, assigned to the user, and returns it as stored, with its errand number. */
export const createSupportErrand = (newErrand: NewSupportErrandDto): Promise<SupportErrand> =>
  apiService.post<SupportErrandApiResponse>('supportmanagement/errands', newErrand).then((res) => res.data.data);

/**
 * Saves changes to an errand; send only the fields that change. `version` is the version the changes
 * are based on: if someone else has changed the errand since, the save is refused with 412.
 * Returns the errand as saved, enriched like a fetch.
 */
export const updateSupportErrand = (
  errandId: string,
  version: number,
  changes: UpdateSupportErrandDto
): Promise<EnrichedSupportErrand> =>
  apiService
    .patch<EnrichedSupportErrandApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}`, changes, {
      headers: { 'If-Match': `"${String(version)}"` },
    })
    .then((res) => res.data.data);
