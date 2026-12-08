import { PersonNumberDto, PersonSearchApiResponse, PersonSearchResult } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** Looks a person up by personal number, YYYYMMDDNNNN; sent in the body to keep it out of URLs. */
export const searchPerson = (personNumber: string): Promise<PersonSearchResult> =>
  apiService
    .post<PersonSearchApiResponse>('citizen/search', { personNumber } satisfies PersonNumberDto)
    .then((res) => res.data.data);
