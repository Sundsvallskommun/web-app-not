import { SupportErrandPage, SupportErrandPageApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';
import dayjs from 'dayjs';

interface ErrandListRequest {
  /** Empty lists and dates don't limit the errands. */
  filters: {
    status: string[];
    /** Label resource paths. */
    type: string[];
    priority: string[];
    channel: string[];
    /** Usernames. */
    assignee: string[];
    /** First and last day of registration, YYYY-MM-DD. */
    from: string;
    to: string;
  };
  /** Free text. */
  query?: string;
  /** Zero-based. */
  page: number;
  size: number;
  /** Property and direction, e.g. `touched,desc`. */
  sort: string;
}

const TIMESTAMP = 'YYYY-MM-DDTHH:mm:ss.SSSZ';

const csv = (values: string[]): string | undefined => (values.length > 0 ? values.join(',') : undefined);

export const getSupportErrands = ({ filters, ...params }: ErrandListRequest): Promise<SupportErrandPage> => {
  const { status, type, priority, channel, assignee, from, to } = filters;
  return apiService
    .get<SupportErrandPageApiResponse>('supportmanagement/errands', {
      params: {
        ...params,
        status: csv(status),
        labelCategory: csv(type),
        priority: csv(priority),
        channel: csv(channel),
        assignedTo: csv(assignee),
        // The backend's limits are exclusive.
        createdFrom: from ? dayjs(from).subtract(1, 'millisecond').format(TIMESTAMP) : undefined,
        createdTo: to ? dayjs(to).add(1, 'day').format(TIMESTAMP) : undefined,
      },
    })
    .then((res) => res.data.data);
};
