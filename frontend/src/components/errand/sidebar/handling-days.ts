import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

import { CLOSED_ERRAND_STATUSES } from '../../../config/supportmanagement';

/**
 * Whole days the errand has been handled: from registration until today, or until it was last
 * modified once closed (a closed errand cannot be changed, so that is when it was closed).
 */
export const handlingDaysOf = (errand: EnrichedSupportErrand, now = dayjs()): number | undefined => {
  if (!errand.created) return undefined;
  const closed = !!errand.status && CLOSED_ERRAND_STATUSES.has(errand.status);
  const end = closed && errand.modified ? dayjs(errand.modified) : now;
  return Math.max(0, end.startOf('day').diff(dayjs(errand.created).startOf('day'), 'day'));
};
