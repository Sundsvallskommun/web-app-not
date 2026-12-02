/** The status Avsluta ärende sets. */
export const SOLVED_STATUS = 'SOLVED';

/** The status Parkera ärende sets. */
export const SUSPENDED_STATUS = 'SUSPENDED';

/** The status Återuppta ärende and Återöppna ärende set. */
export const ONGOING_STATUS = 'ONGOING';

/**
 * Statuses of an errand that is closed.
 * Keep in step with `CLOSED_ERRAND_STATUSES` in backend/src/config/supportmanagement.ts.
 */
export const CLOSED_ERRAND_STATUSES: ReadonlySet<string> = new Set([SOLVED_STATUS]);

/** Statuses set only through their own buttons, so the status dialog leaves them out. */
export const STATUSES_SET_BY_BUTTONS: ReadonlySet<string> = new Set([SOLVED_STATUS, SUSPENDED_STATUS]);
