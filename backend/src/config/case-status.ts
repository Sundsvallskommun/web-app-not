import {
  CASEDATA_REQUEST_TARGETS,
  HANDOVER_TARGETS,
  MUNICIPALITY_ID,
  RELATED_ERRAND_NAMESPACES,
  RELATED_ERRAND_SYSTEMS,
  SUPPORTMANAGEMENT_NAMESPACE,
} from '@config';

import { getApiBase } from '@/config/api-config';

export const caseStatusPath = (...subPaths: string[]): string => [getApiBase('casestatus'), MUNICIPALITY_ID, ...subPaths].join('/');

/** CaseStatus answers for errands in every system. NOT shows those in its own namespace and in RELATED_ERRAND_NAMESPACES. */
export const VISIBLE_CASE_NAMESPACES: ReadonlySet<string> = new Set([
  SUPPORTMANAGEMENT_NAMESPACE,
  ...RELATED_ERRAND_NAMESPACES,
  ...HANDOVER_TARGETS,
  ...CASEDATA_REQUEST_TARGETS,
]);

/** Systems without namespaces whose errands NOT shows, from RELATED_ERRAND_SYSTEMS. */
export const VISIBLE_CASE_SYSTEMS: ReadonlySet<string> = new Set(RELATED_ERRAND_SYSTEMS);
