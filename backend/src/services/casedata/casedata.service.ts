import { CASE_TYPES_CACHE_TTL_MS, casedataErrandsPath, casedataMetadataPath } from '@/config/casedata';
import { CaseType, Errand } from '@/data-contracts/case-data/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

/** A Casedata errand, read by its id. */
export const getCasedataErrand = async (apiService: ApiService, namespace: string, errandId: string, user: User): Promise<Errand> => {
  const { data } = await apiService.get<Errand>({ url: casedataErrandsPath(namespace, errandId), sentBy: user });
  return data;
};

/** Each namespace's case types by code, with when they were read. */
const caseTypeCache = new Map<string, { readAt: number; displayNames: Map<string, string> }>();

const readDisplayNames = async (apiService: ApiService, namespace: string, user: User): Promise<Map<string, string>> => {
  const cached = caseTypeCache.get(namespace);
  if (cached && Date.now() - cached.readAt < CASE_TYPES_CACHE_TTL_MS) {
    return cached.displayNames;
  }
  const { data } = await apiService.get<CaseType[]>({ url: casedataMetadataPath(namespace, 'casetypes'), sentBy: user });
  const displayNames = new Map(data.flatMap(({ type, displayName }) => (type && displayName ? [[type, displayName] as const] : [])));
  caseTypeCache.set(namespace, { readAt: Date.now(), displayNames });
  return displayNames;
};

/**
 * The case type's display name in the namespace, e.g. Övrigt for MEX_OTHER, from Casedata's own metadata, so NOT keeps
 * no list of its own. Read once an hour per namespace; the code itself when it has none or the metadata cannot be read.
 */
export const caseTypeDisplayName = async (apiService: ApiService, namespace: string, caseType: string, user: User): Promise<string> => {
  try {
    return (await readDisplayNames(apiService, namespace, user)).get(caseType) ?? caseType;
  } catch (error) {
    logger.warn(`The case types of ${namespace} could not be read, so ${caseType} is shown by its code`, error);
    return caseType;
  }
};
