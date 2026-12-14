import { MUNICIPALITY_ID, SUPPORTMANAGEMENT_NAMESPACE } from '@config';

import { getApiBase } from '@/config/api-config';

export const caseStatusPath = (...subPaths: string[]): string => [getApiBase('casestatus'), MUNICIPALITY_ID, ...subPaths].join('/');

/**
 * CaseStatus answers for errands in every system. NOT shows its own and those of the namespaces below, the ones Draken
 * shows its users who may see other namespaces.
 */
export const VISIBLE_CASE_NAMESPACES: ReadonlySet<string> = new Set([
  SUPPORTMANAGEMENT_NAMESPACE,
  'SBK_MEX',
  'SBK_PARKING_PERMIT',
  'CONTACTSUNDSVALL',
]);

/** Systems without namespaces whose errands NOT shows. */
export const VISIBLE_CASE_SYSTEMS: ReadonlySet<string> = new Set(['OPEN_E_PLATFORM', 'BYGGR']);
