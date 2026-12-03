/** The status of a newly received errand. */
const NEW_STATUS = 'NEW';

/** The status Avsluta ärende sets. */
export const SOLVED_STATUS = 'SOLVED';

/** The status Parkera ärende sets. */
export const SUSPENDED_STATUS = 'SUSPENDED';

/** The status Återuppta ärende and Återöppna ärende set. */
export const ONGOING_STATUS = 'ONGOING';

/** NOT's namespace statuses, grouped the way the side nav counts them. */
export const NEW_STATUSES = [NEW_STATUS];
export const ONGOING_STATUSES = [ONGOING_STATUS];
export const SUSPENDED_STATUSES = [SUSPENDED_STATUS];
export const ACTIVE_STATUSES = [...NEW_STATUSES, ...ONGOING_STATUSES, ...SUSPENDED_STATUSES];

/**
 * Statuses of an errand that is closed.
 * Keep in step with `CLOSED_ERRAND_STATUSES` in backend/src/config/supportmanagement.ts.
 */
export const CLOSED_STATUSES = [SOLVED_STATUS];

/** Whether an errand with this status is closed: then it can only be reopened. */
export const isClosedErrand = (status?: string): boolean => !!status && CLOSED_STATUSES.includes(status);

export const isSuspendedErrand = (status?: string): boolean => !!status && SUSPENDED_STATUSES.includes(status);

/** Statuses set only through their own buttons, so the status dialog leaves them out. */
export const STATUSES_SET_BY_BUTTONS: ReadonlySet<string> = new Set([SOLVED_STATUS, SUSPENDED_STATUS]);
