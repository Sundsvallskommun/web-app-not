import { MUNICIPALITY_ID, SUPPORTMANAGEMENT_NAMESPACE } from '@config';

import { getApiBase } from '@/config/api-config';
import { Errand, Priority } from '@/data-contracts/supportmanagement/data-contracts';

/** Errands in any namespace, for the errands of other namespaces that NOT reads, such as related errands. */
export const namespaceErrandsPath = (namespace: string, ...subPaths: string[]): string =>
  [getApiBase('supportmanagement'), MUNICIPALITY_ID, namespace, 'errands', ...subPaths].join('/');

export const supportErrandsPath = (...subPaths: string[]): string => namespaceErrandsPath(SUPPORTMANAGEMENT_NAMESPACE, ...subPaths);

/** The metadata of any namespace, such as that of a namespace an errand is handed over to. */
export const namespaceMetadataPath = (namespace: string, ...subPaths: string[]): string =>
  [getApiBase('supportmanagement'), MUNICIPALITY_ID, namespace, 'metadata', ...subPaths].join('/');

export const supportMetadataPath = (...subPaths: string[]): string => namespaceMetadataPath(SUPPORTMANAGEMENT_NAMESPACE, ...subPaths);

/** Every namespace's config; SupportManagement takes the municipality as the query parameter `municipalityId`. */
export const namespaceConfigsPath = (): string => [getApiBase('supportmanagement'), 'namespace-configs'].join('/');

/** resourceName of the ROOT label that holds the errand categorization in the namespace's label tree. */
export const CATEGORIZATION_ROOT = 'CATEGORYROOT';

export const NEW_SUPPORT_ERRAND_DEFAULTS = {
  title: 'Nytt ärende',
  priority: Priority.MEDIUM,
  status: 'NEW',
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

/** The status that closes an errand, as Avsluta ärende sets it. */
export const CLOSING_STATUS = 'SOLVED';
