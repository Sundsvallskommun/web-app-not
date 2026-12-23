import { SUPPORTMANAGEMENT_NAMESPACE } from '@config';
import { isUUID } from 'class-validator';

import { VISIBLE_CASE_NAMESPACES } from '@/config/case-status';
import { CASE_MEANING_PARAMETER, CASEDATA_NEW_STATUS, CASEDATA_NEW_STATUS_CODE } from '@/config/casedata';
import {
  CASEDATA_RELATION_SERVICE,
  ERRAND_RESOURCE_TYPE,
  isCasedataService,
  isSupportManagementService,
  LINK_RELATION_TYPE,
  RelationDirection,
  RELATIONS_PAGE_LIMIT,
  relationServiceOf,
  relationsPath,
  SUPPORTMANAGEMENT_RELATION_SERVICE,
} from '@/config/relations';
import { SUPPORT_REQUEST_RELATION_TYPE } from '@/config/support-request';
import { namespaceErrandsPath, supportErrandsPath } from '@/config/supportmanagement';
import { CaseStatusResponse } from '@/data-contracts/casestatus/data-contracts';
import { Direction, Relation, RelationPagedResponse, ResourceIdentifier } from '@/data-contracts/relations/data-contracts';
import { Errand } from '@/data-contracts/supportmanagement/data-contracts';
import { NewErrandRelationInput } from '@/dtos/relations/new-errand-relation.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { ErrandRelation } from '@/responses/relations/errand-relation.response';
import ApiService from '@/services/api.service';
import { caseTypeDisplayName, getCasedataErrand } from '@/services/casedata/casedata.service';
import { findLinkableErrand } from '@/services/casestatus/case-status.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

/** Reads the errand in NOT's namespace, so that one in another namespace answers 404. */
const assertOwnErrand = async (apiService: ApiService, errandId: string, user: User): Promise<void> => {
  await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
};

const directionOf = (relation: Relation, errandId: string): RelationDirection =>
  relation.source.resourceId === errandId ? RelationDirection.OUTGOING : RelationDirection.INCOMING;

const otherEnd = (relation: Relation, errandId: string): ResourceIdentifier =>
  directionOf(relation, errandId) === RelationDirection.OUTGOING ? relation.target : relation.source;

/** An errand in a SupportManagement namespace, as a resource in Relations. */
export const supportManagementErrand = (errandId: string, namespace: string): ResourceIdentifier => ({
  resourceId: errandId,
  type: ERRAND_RESOURCE_TYPE,
  service: SUPPORTMANAGEMENT_RELATION_SERVICE,
  namespace,
});

const isRemovable = (relation: Relation, errandId: string): boolean =>
  relation.type === LINK_RELATION_TYPE && relation.source.resourceId === errandId;

/** Every relation the errand is at either end of, up to RELATIONS_PAGE_LIMIT; past that the oldest are listed and the rest logged. */
const findRelations = async (apiService: ApiService, errandId: string, user: User): Promise<Relation[]> => {
  const filter = `source.resourceId:'${errandId}' or target.resourceId:'${errandId}'`;
  const res = await apiService.get<RelationPagedResponse>({
    url: relationsPath(),
    params: { filter, sortDirection: Direction.ASC, limit: RELATIONS_PAGE_LIMIT },
    sentBy: user,
  });
  const relations = res.data.relations ?? [];
  return relations;
};

/**
 * Refuses relations the errand is at neither end of. SupportManagement copies a conversation to the other end of each of
 * its relations, and deletes them with the errand, so a foreign one would reach, or remove, someone else's.
 */
export const assertErrandRelations = async (apiService: ApiService, errandId: string, relationIds: string[], user: User): Promise<void> => {
  const own = new Set((await findRelations(apiService, errandId, user)).flatMap(({ id }) => (id ? [id.toLowerCase()] : [])));
  if (!relationIds.every(relationId => own.has(relationId.toLowerCase()))) {
    throw new HttpException(400, 'relationIds must be relations of the errand');
  }
};

/** The other errand as CaseStatus shows it, with its title, status code and case type as its own system has them. */
interface ResolvedErrand {
  caseStatus?: CaseStatusResponse;
  title?: string;
  status?: string;
  caseType?: string;
}

const CASEDATA_ERRAND_ID = /^\d+$/;

/** A SupportManagement errand: its title and status code, and CaseStatus's entry found by its number. */
const resolveSupportManagementErrand = async (apiService: ApiService, namespace: string, errandId: string, user: User): Promise<ResolvedErrand> => {
  const { data: errand } = await apiService.get<Errand>({ url: namespaceErrandsPath(namespace, errandId), sentBy: user });
  const caseStatus = errand.errandNumber ? await findLinkableErrand(apiService, errand.errandNumber, errandId, user) : undefined;
  return {
    ...(caseStatus && { caseStatus }),
    ...(errand.title && { title: errand.title }),
    ...(errand.status && { status: errand.status }),
  };
};

/**
 * A Casedata errand (MEX): CaseStatus's entry found by its number, which only Casedata knows from the id, its title
 * from `caseMeaning` (Casedata errands have none), its case type's display name, and the code NEW while it has just come
 * in, so it shows as new does; Casedata has no other status codes.
 */
const resolveCasedataErrand = async (apiService: ApiService, namespace: string, errandId: string, user: User): Promise<ResolvedErrand> => {
  const errand = await getCasedataErrand(apiService, namespace, errandId, user);
  const [caseStatus, caseType] = await Promise.all([
    errand.errandNumber ? findLinkableErrand(apiService, errand.errandNumber, errandId, user) : undefined,
    errand.caseType ? caseTypeDisplayName(apiService, namespace, errand.caseType, user) : undefined,
  ]);
  const title = errand.extraParameters?.find(({ key }) => key === CASE_MEANING_PARAMETER)?.values?.[0];
  return {
    ...(caseStatus && { caseStatus }),
    ...(title && { title }),
    ...(errand.status?.statusType === CASEDATA_NEW_STATUS && { status: CASEDATA_NEW_STATUS_CODE }),
    ...(caseType && { caseType }),
  };
};

/**
 * The other errand as CaseStatus shows it, with its title. SupportManagement and Casedata errands in namespaces NOT
 * shows can be resolved; errands in other services and namespaces are left unresolved. So is one whose lookup fails for
 * any reason (removed, refused, an upstream error), so that one errand cannot take the whole list down.
 */
const resolveRelatedErrand = async (apiService: ApiService, related: ResourceIdentifier, user: User): Promise<ResolvedErrand> => {
  const { resourceId, service } = related;
  const supportManagement = isSupportManagementService(service);
  const namespace = related.namespace ?? (supportManagement ? SUPPORTMANAGEMENT_NAMESPACE : '');
  if (!VISIBLE_CASE_NAMESPACES.has(namespace)) {
    return {};
  }
  try {
    if (supportManagement && isUUID(resourceId)) {
      return await resolveSupportManagementErrand(apiService, namespace, resourceId, user);
    }
    if (isCasedataService(service) && CASEDATA_ERRAND_ID.test(resourceId)) {
      return await resolveCasedataErrand(apiService, namespace, resourceId, user);
    }
    return {};
  } catch (error) {
    logger.warn(`Related errand ${namespace}/${resourceId} left unresolved`, error);
    return {};
  }
};

const toErrandRelation = (
  relation: Relation & { id: string },
  errandId: string,
  { caseStatus, title, status, caseType }: ResolvedErrand = {},
): ErrandRelation => ({
  id: relation.id,
  type: relation.type,
  direction: directionOf(relation, errandId),
  removable: isRemovable(relation, errandId),
  ...(relation.created && { created: relation.created }),
  related: otherEnd(relation, errandId),
  ...(caseStatus && { relatedErrand: caseStatus }),
  ...(title && { relatedTitle: title }),
  ...(status && { relatedStatus: status }),
  ...(caseType && { relatedCaseType: caseType }),
});

/** The errand's relations in both directions, each with the errand at the other end resolved where it can be. */
export const listErrandRelations = async (apiService: ApiService, errandId: string, user: User): Promise<ErrandRelation[]> => {
  const [, relations] = await Promise.all([assertOwnErrand(apiService, errandId, user), findRelations(apiService, errandId, user)]);
  const withIds = relations.filter((relation): relation is Relation & { id: string } => !!relation.id);

  return Promise.all(
    withIds.map(async relation => toErrandRelation(relation, errandId, await resolveRelatedErrand(apiService, otherEnd(relation, errandId), user))),
  );
};

/** Links the errand with one found through CaseStatus. Where that errand is, is taken from CaseStatus, not from the client. */
export const createErrandRelation = async (
  apiService: ApiService,
  errandId: string,
  { errandNumber, caseId }: NewErrandRelationInput,
  user: User,
): Promise<ErrandRelation> => {
  if (caseId === errandId) {
    throw new HttpException(400, 'An errand cannot be linked with itself');
  }
  const [, relatedErrand, relations] = await Promise.all([
    assertOwnErrand(apiService, errandId, user),
    findLinkableErrand(apiService, errandNumber, caseId, user),
    findRelations(apiService, errandId, user),
  ]);
  if (!relatedErrand?.system) {
    throw new HttpException(404, 'No errand to link with has that errand number and caseId');
  }
  if (relations.some(relation => otherEnd(relation, errandId).resourceId === caseId)) {
    throw new HttpException(409, 'The errands are already related');
  }

  const relation: Relation = {
    type: LINK_RELATION_TYPE,
    source: supportManagementErrand(errandId, SUPPORTMANAGEMENT_NAMESPACE),
    target: {
      resourceId: caseId,
      type: ERRAND_RESOURCE_TYPE,
      service: relationServiceOf(relatedErrand.system),
      ...(relatedErrand.namespace && { namespace: relatedErrand.namespace }),
    },
  };
  const res = await apiService.post<unknown>({ url: relationsPath(), data: relation, sentBy: user });

  const id = idFromLocation(res.location);
  if (!id) {
    throw new HttpException(502, 'Relations did not say where the relation was saved');
  }
  return toErrandRelation({ ...relation, id }, errandId, { caseStatus: relatedErrand });
};

/** An errand in a Casedata namespace, as a resource in Relations; Casedata errand ids are numbers. */
export const casedataErrand = (errandId: number, namespace: string): ResourceIdentifier => ({
  resourceId: String(errandId),
  type: ERRAND_RESOURCE_TYPE,
  service: CASEDATA_RELATION_SERVICE,
  namespace,
});

/**
 * Relates NOT's errand to the errand an uppdrag created in another namespace, in SupportManagement or Casedata, unless an
 * earlier try of the same uppdrag already did; returns the relation's id. No errand is read here: the caller has just read
 * or created both.
 */
export const ensureSupportRequestRelation = async (
  apiService: ApiService,
  errandId: string,
  target: ResourceIdentifier,
  user: User,
): Promise<string> => {
  const createdErrandId = target.resourceId;
  // Asked for by both ends, so the one relation it can be is found however many the errand has.
  const filter = `type:'${SUPPORT_REQUEST_RELATION_TYPE}' and source.resourceId:'${errandId}' and target.resourceId:'${createdErrandId}'`;
  const { data } = await apiService.get<RelationPagedResponse>({ url: relationsPath(), params: { filter }, sentBy: user });
  const existing = data.relations?.find(
    relation =>
      relation.type === SUPPORT_REQUEST_RELATION_TYPE && relation.source.resourceId === errandId && relation.target.resourceId === createdErrandId,
  );
  if (existing?.id) {
    return existing.id;
  }
  const relation: Relation = {
    type: SUPPORT_REQUEST_RELATION_TYPE,
    source: supportManagementErrand(errandId, SUPPORTMANAGEMENT_NAMESPACE),
    target,
  };
  const res = await apiService.post<unknown>({ url: relationsPath(), data: relation, sentBy: user });
  const id = idFromLocation(res.location);
  if (!id) {
    throw new HttpException(502, 'Relations did not say where the relation was saved');
  }
  return id;
};

/** Removes a link the errand made. A relation it is not part of answers 404; one it did not make itself, 403. */
export const removeErrandRelation = async (apiService: ApiService, errandId: string, relationId: string, user: User): Promise<void> => {
  const [, { data: relation }] = await Promise.all([
    assertOwnErrand(apiService, errandId, user),
    apiService.get<Relation>({ url: relationsPath(relationId), sentBy: user }),
  ]);
  if (relation.source.resourceId !== errandId && relation.target.resourceId !== errandId) {
    throw new HttpException(404, 'Not found');
  }
  if (!isRemovable(relation, errandId)) {
    throw new HttpException(403, 'Only a link made from this errand can be removed from it');
  }
  await apiService.delete<unknown>({ url: relationsPath(relationId), sentBy: user });
};
