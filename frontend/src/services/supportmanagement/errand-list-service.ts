import { SupportErrandPage, SupportErrandPageApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

interface ErrandListRequest {
  /** Leave out to list every status. */
  status?: string[];
  /** Zero-based. */
  page: number;
  size: number;
  /** Property and direction, e.g. `touched,desc`. */
  sort: string;
}

export const getSupportErrands = ({ status, ...params }: ErrandListRequest): Promise<SupportErrandPage> =>
  apiService
    .get<SupportErrandPageApiResponse>('supportmanagement/errands', {
      params: { ...params, status: status?.join(',') },
    })
    .then((res) => res.data.data);
