import { EnrichedSupportErrand, UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import dayjs, { Dayjs } from 'dayjs';

import { NEW_STATUS, ONGOING_STATUS, SOLVED_STATUS, SUSPENDED_STATUS } from '../../../config/supportmanagement';

/** The hour of the day a parked errand wakes up, as in Draken. */
const RESUME_HOUR = 7;

/** Moves the errand to another status. Leaving SUSPENDED also clears the suspension. */
export const statusChange = (errand: EnrichedSupportErrand, status: string): UpdateSupportErrandDto => ({
  status,
  ...(errand.status === SUSPENDED_STATUS && { suspension: {} }),
});

export const closing = (errand: EnrichedSupportErrand): UpdateSupportErrandDto => statusChange(errand, SOLVED_STATUS);

export const resuming = (errand: EnrichedSupportErrand): UpdateSupportErrandDto => statusChange(errand, ONGOING_STATUS);

export const reopening = (errand: EnrichedSupportErrand): UpdateSupportErrandDto =>
  statusChange(errand, ONGOING_STATUS);

/** Parks the errand from now until the morning of `until` (YYYY-MM-DD). */
export const parking = (until: string, now: Dayjs = dayjs()): UpdateSupportErrandDto => ({
  status: SUSPENDED_STATUS,
  suspension: {
    suspendedFrom: now.toISOString(),
    suspendedTo: dayjs(until).hour(RESUME_HOUR).toISOString(),
  },
});

/** Hands the errand to a handler. A new errand is then being worked on, as in the prototype. */
export const assigning = (errand: EnrichedSupportErrand, username: string): UpdateSupportErrandDto => ({
  assignedUserId: username,
  ...(errand.status === NEW_STATUS && { status: ONGOING_STATUS }),
});
