import { MUNICIPALITY_ID, SUPPORTMANAGEMENT_NAMESPACE } from '@config';

import { getApiBase } from '@/config/api-config';
import { Errand, Priority } from '@/data-contracts/supportmanagement/data-contracts';

export const supportErrandsPath = (...subPaths: string[]): string =>
  [getApiBase('supportmanagement'), MUNICIPALITY_ID, SUPPORTMANAGEMENT_NAMESPACE, 'errands', ...subPaths].join('/');

export const supportMetadataPath = (...subPaths: string[]): string =>
  [getApiBase('supportmanagement'), MUNICIPALITY_ID, SUPPORTMANAGEMENT_NAMESPACE, 'metadata', ...subPaths].join('/');

/** resourceName of the ROOT label that holds the errand categorization in the namespace's label tree. */
export const CATEGORIZATION_ROOT = 'CATEGORYROOT';

/** The status of a newly received errand. */
export const NEW_STATUS = 'NEW';

/** The status of an errand being worked on: taking a new errand and reopening a closed one set it. */
export const ONGOING_STATUS = 'ONGOING';

export const NEW_SUPPORT_ERRAND_DEFAULTS = {
  title: 'Nytt ärende',
  priority: Priority.MEDIUM,
  status: NEW_STATUS,
  channel: 'PHONE',
} as const satisfies Errand;

/**
 * SupportManagement can promise more bytes than it sends, and the download then stalls for about two minutes before
 * it fails. Axios applies this as an idle limit once the response has started, so large files keep loading while data
 * flows.
 */
export const ATTACHMENT_STALL_TIMEOUT_MS = 30_000;

/** Statuses of an errand that is closed: its notes can no longer be written, changed or removed, and anyone may reopen it. */
export const CLOSED_ERRAND_STATUSES: ReadonlySet<string> = new Set(['SOLVED']);
