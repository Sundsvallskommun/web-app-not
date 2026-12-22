import { CASEDATA_REQUEST_TARGETS, MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const casedataErrandsPath = (namespace: string, ...subPaths: string[]): string =>
  [getApiBase('case-data'), MUNICIPALITY_ID, namespace, 'errands', ...subPaths].join('/');

export const casedataMetadataPath = (namespace: string, ...subPaths: string[]): string =>
  [getApiBase('case-data'), MUNICIPALITY_ID, namespace, 'metadata', ...subPaths].join('/');

/** How long a namespace's case types and their display names are kept before they are read again. */
export const CASE_TYPES_CACHE_TTL_MS = 60 * 60 * 1000;

/** A Casedata namespace an uppdrag can be sent to, and how the errand it creates there is typed. */
export interface CasedataRequestTarget {
  namespace: string;
  displayName: string;
  /** Casedata has no categorization: the case type says what the errand is. */
  caseType: string;
}

/** The Casedata namespaces NOT knows how to create an uppdrag errand in. Which are offered is CASEDATA_REQUEST_TARGETS. */
const KNOWN_CASEDATA_REQUEST_TARGETS: readonly CasedataRequestTarget[] = [
  // MEX_OTHER ("Övrigt") until MEX has a case type for errands from NOT.
  { namespace: 'SBK_MEX', displayName: 'Mark och exploatering (MEX)', caseType: 'MEX_OTHER' },
];

/** The Casedata namespaces from CASEDATA_REQUEST_TARGETS that NOT knows, in their order. */
export const CASEDATA_REQUEST_TARGET_LIST: readonly CasedataRequestTarget[] = CASEDATA_REQUEST_TARGETS.flatMap(namespace => {
  const target = KNOWN_CASEDATA_REQUEST_TARGETS.find(candidate => candidate.namespace === namespace);
  return target ? [target] : [];
});

export const casedataRequestTarget = (namespace: string): CasedataRequestTarget | undefined =>
  CASEDATA_REQUEST_TARGET_LIST.find(target => target.namespace === namespace);

/** The status a Casedata errand starts with, as Draken's forward sets it. */
export const CASEDATA_NEW_STATUS = 'Ärende inkommit';

/** The status code a new Casedata errand is shown with, as a new SupportManagement errand is: Casedata has no codes. */
export const CASEDATA_NEW_STATUS_CODE = 'NEW';

/** How a Casedata conversation message names a handler as its writer, as Draken names them. */
export const AD_ACCOUNT_IDENTIFIER = 'adAccount';

/** Extra parameter MEX shows as the errand's meaning: the uppdrag's title, as Casedata errands have none. */
export const CASE_MEANING_PARAMETER = 'caseMeaning';

/** Extra parameter naming the NOT errand an uppdrag came from, under the key Draken's forward uses. */
export const SUPPORT_ERRAND_NUMBER_PARAMETER = 'supportManagementErrandNumber';
