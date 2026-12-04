import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

import { isClosedErrand } from '../../../config/supportmanagement';

/**
 * Whole days the errand has been handled: from registration until today, or until it was last
 * modified once closed (a closed errand cannot be changed, so that is when it was closed).
 */
export const handlingDaysOf = (errand: EnrichedSupportErrand, now = dayjs()): number | undefined => {
  if (!errand.created) return undefined;
  const closed = isClosedErrand(errand.status);
  const end = closed && errand.modified ? dayjs(errand.modified) : now;
  return Math.max(0, end.startOf('day').diff(dayjs(errand.created).startOf('day'), 'day'));
};
