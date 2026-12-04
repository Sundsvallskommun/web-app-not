import { SupportErrandCountApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

export const ERRAND_COUNT_KEYS = ['mine', 'all', 'new', 'ongoing', 'suspended'] as const;

export type ErrandCountKey = (typeof ERRAND_COUNT_KEYS)[number];

/** A missing key is still loading; `null` means the count couldn't be fetched. */
export type ErrandCounts = Partial<Record<ErrandCountKey, number | null>>;

export interface ErrandCountFilter {
  /** Leave out to count every status. */
  status?: string[];
  /** Usernames of the assigned handlers. */
  assignedTo?: string[];
}

export const getSupportErrandCount = ({ status, assignedTo }: ErrandCountFilter): Promise<number> =>
  apiService
    .get<SupportErrandCountApiResponse>('supportmanagement/errands/count', {
      params: { status: status?.join(','), assignedTo: assignedTo?.join(',') },
    })
    .then((res) => res.data.data.count ?? 0);
