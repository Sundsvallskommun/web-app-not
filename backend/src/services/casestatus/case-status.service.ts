import { caseStatusPath, VISIBLE_CASE_NAMESPACES, VISIBLE_CASE_SYSTEMS } from '@/config/case-status';
import { CaseStatusResponse } from '@/data-contracts/casestatus/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

/** A CaseStatus hit NOT may show and link with: in a visible namespace, or in a visible system that has none. */
const isLinkable = (errand: CaseStatusResponse): boolean => {
  if (!errand.caseId || !errand.system) {
    return false;
  }
  return errand.namespace ? VISIBLE_CASE_NAMESPACES.has(errand.namespace) : VISIBLE_CASE_SYSTEMS.has(errand.system);
};

type CaseLookup = { errandNumber: string } | { propertyDesignation: string };

const findLinkableErrands = async (apiService: ApiService, lookup: CaseLookup, user: User): Promise<CaseStatusResponse[]> => {
  const res = await apiService.get<CaseStatusResponse[]>({ url: caseStatusPath('errands', 'statuses'), params: lookup, sentBy: user });
  return res.data.filter(isLinkable);
};

const submittedAt = (errand: CaseStatusResponse): number => Date.parse(errand.firstSubmitted ?? '') || 0;

/** Errands in any system with this errand number or property designation, the latest submitted first. */
export const searchLinkableErrands = async (apiService: ApiService, query: string, user: User): Promise<CaseStatusResponse[]> => {
  const [byErrandNumber, byPropertyDesignation] = await Promise.all([
    findLinkableErrands(apiService, { errandNumber: query }, user),
    findLinkableErrands(apiService, { propertyDesignation: query }, user),
  ]);
  const unique = new Map([...byErrandNumber, ...byPropertyDesignation].map(errand => [`${errand.system ?? ''}:${errand.caseId ?? ''}`, errand]));
  return [...unique.values()].sort((first, second) => submittedAt(second) - submittedAt(first));
};

/** The errand with this number and id, when it is one NOT may show and link with. */
export const findLinkableErrand = async (
  apiService: ApiService,
  errandNumber: string,
  caseId: string,
  user: User,
): Promise<CaseStatusResponse | undefined> => {
  const errands = await findLinkableErrands(apiService, { errandNumber }, user);
  return errands.find(errand => errand.caseId === caseId);
};
