import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const relationsPath = (...subPaths: string[]): string => [getApiBase('relations'), MUNICIPALITY_ID, 'relations', ...subPaths].join('/');

/**
 * Relations read for one errand. Relations answers one page (dept44's default, 100, at most 1000) and the list reads only
 * that, so the limit is stated here rather than left to the default; an errand with more is logged.
 */
export const RELATIONS_PAGE_LIMIT = 100;

/** The relation a handler makes between two errands; the only kind NOT creates and removes. */
export const LINK_RELATION_TYPE = 'LINK';

/** What every errand is, as a resource in Relations. */
export const ERRAND_RESOURCE_TYPE = 'case';

/** The service name NOT's own errands are saved under, spelled as Draken spells it. */
export const SUPPORTMANAGEMENT_RELATION_SERVICE = 'supportmanagement';

/** The service name Casedata errands are saved under, spelled as Draken spells it. */
export const CASEDATA_RELATION_SERVICE = 'case-data';

/** Relation service names for CaseStatus systems that Draken spells otherwise; any other system is its name in lower case. */
const RELATION_SERVICE_BY_SYSTEM: Readonly<Record<string, string>> = {
  SUPPORT_MANAGEMENT: SUPPORTMANAGEMENT_RELATION_SERVICE,
  CASE_DATA: CASEDATA_RELATION_SERVICE,
};

/** The service a relation names for an errand found in CaseStatus, so that Draken reads the relations NOT makes. */
export const relationServiceOf = (system: string): string => RELATION_SERVICE_BY_SYSTEM[system] ?? system.toLowerCase();

/** Relations holds the service names spelled in several ways ('supportmanagement', 'support-management', 'SUPPORT_MANAGEMENT'). */
export const isSupportManagementService = (service: string): boolean =>
  service.toLowerCase().replace(/[-_]/g, '') === SUPPORTMANAGEMENT_RELATION_SERVICE;

/** Casedata's service name, too, is spelled in several ways ('case-data', 'CASE_DATA', 'casedata'). */
export const isCasedataService = (service: string): boolean =>
  service.toLowerCase().replace(/[-_]/g, '') === CASEDATA_RELATION_SERVICE.replace('-', '');

/** Which way a relation points, seen from the errand it is read for. */
export enum RelationDirection {
  /** This errand is the relation's source. */
  OUTGOING = 'OUTGOING',
  /** This errand is the relation's target. */
  INCOMING = 'INCOMING',
}
