import { SupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';

/** The status of a newly received errand. */
export const NEW_STATUS = 'NEW';

/** The status Avsluta ärende sets. */
export const SOLVED_STATUS = 'SOLVED';

/** The status Parkera ärende sets. */
export const SUSPENDED_STATUS = 'SUSPENDED';

/** The status Återuppta ärende and Återöppna ärende set. */
export const ONGOING_STATUS = 'ONGOING';

const PENDING_STATUS = 'PENDING';

/** NOT's namespace statuses, grouped the way the side nav counts them. */
export const NEW_STATUSES = [NEW_STATUS];
export const ONGOING_STATUSES = [ONGOING_STATUS, PENDING_STATUS];
export const SUSPENDED_STATUSES = [SUSPENDED_STATUS];

/**
 * Statuses of an errand that is closed.
 * Keep in step with `CLOSED_ERRAND_STATUSES` in backend/src/config/supportmanagement.ts.
 */
export const CLOSED_STATUSES = [SOLVED_STATUS];

/** Statuses of an errand still to be worked on. NEW counts too: an errand the handler registers is NEW and theirs. */
export const OPEN_STATUSES = [...NEW_STATUSES, ...ONGOING_STATUSES];

/** Whether an errand with this status is closed: then it can only be reopened. */
export const isClosedErrand = (status?: string): boolean => !!status && CLOSED_STATUSES.includes(status);

export const isSuspendedErrand = (status?: string): boolean => !!status && SUSPENDED_STATUSES.includes(status);

/** The channels an errand can come through, in the order Draken offers them, named in `supporterrand:channel`. */
export const CHANNELS = [
  'PHONE',
  'CHAT',
  'EMAIL',
  'IN_PERSON',
  'SOCIAL_MEDIA',
  'ESERVICE',
  'ESERVICE_INTERNAL',
  'WEB_UI',
  'MIGRATION',
];

/**
 * The channel a new errand is registered with, unless the handler chooses another.
 * Keep in step with `NEW_SUPPORT_ERRAND_DEFAULTS` in backend/src/config/supportmanagement.ts.
 */
export const NEW_ERRAND_CHANNEL = 'PHONE';

/** An errand's priorities, highest first, named in `supporterrand:priority`. */
export const PRIORITIES = [
  SupportErrandPriorityEnum.HIGH,
  SupportErrandPriorityEnum.MEDIUM,
  SupportErrandPriorityEnum.LOW,
];

/** Statuses set only through their own buttons, so the status dialog leaves them out. */
export const STATUSES_SET_BY_BUTTONS: ReadonlySet<string> = new Set([SOLVED_STATUS, SUSPENDED_STATUS]);

/**
 * Whether a relation's errand is in SupportManagement, however Relations spells it ('supportmanagement',
 * 'SUPPORT_MANAGEMENT'). Kept in step with the backend's isSupportManagementService (backend/src/config/relations.ts).
 */
export const isSupportManagementService = (service: string): boolean =>
  service.toLowerCase().replace(/[-_]/g, '') === 'supportmanagement';
