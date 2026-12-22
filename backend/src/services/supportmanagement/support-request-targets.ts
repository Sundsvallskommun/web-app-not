import { CASEDATA_REQUEST_TARGET_LIST } from '@/config/casedata';
import { SUPPORT_REQUEST_LABEL, SupportRequestSystem } from '@/config/support-request';
import { namespaceMetadataPath } from '@/config/supportmanagement';
import { MetadataResponse } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportRequestTarget } from '@/responses/supportmanagement/support-request.response';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

import { assertHandoverTarget, listHandoverTargets } from './support-handover.service';
import { supportRequestLabelIds } from './support-request-label';

/** What an uppdrag to the namespace is registered with there. */
export interface SupportRequestRegistration {
  /** The uppdrag label and every label above it. */
  labelIds: string[];
  contactReasons: string[];
}

/** How an uppdrag is registered in the namespace; undefined when it lacks the uppdrag label, or has it twice. */
const readRegistration = async (apiService: ApiService, namespace: string, user: User): Promise<SupportRequestRegistration | undefined> => {
  const { data: metadata } = await apiService.get<MetadataResponse>({ url: namespaceMetadataPath(namespace), sentBy: user });
  const labelIds = supportRequestLabelIds(metadata.labels?.labelStructure ?? [], SUPPORT_REQUEST_LABEL);
  if (!labelIds) return undefined;
  return { labelIds, contactReasons: (metadata.contactReasons ?? []).flatMap(({ reason }) => (reason ? [reason] : [])) };
};

/**
 * The handover targets an uppdrag can go to, in their order: those with exactly one uppdrag label. One without is left
 * out; so is one whose metadata cannot be read, with a warning, so that one namespace cannot take the whole list down.
 * The Casedata targets (CASEDATA_REQUEST_TARGETS) follow.
 */
export const listSupportRequestTargets = async (apiService: ApiService, user: User): Promise<SupportRequestTarget[]> => {
  const targets = await listHandoverTargets(apiService, user);
  const registrations = await Promise.all(
    targets.map(({ namespace }) =>
      readRegistration(apiService, namespace, user).catch((error: unknown) => {
        logger.warn(`The metadata of ${namespace} could not be read, so it is not offered for uppdrag`, error);
        return undefined;
      }),
    ),
  );
  const supportManagementTargets = targets.flatMap((target, index) => {
    const registration = registrations[index];
    return registration
      ? [
          {
            namespace: target.namespace,
            displayName: target.displayName,
            system: SupportRequestSystem.SUPPORT_MANAGEMENT,
            contactReasons: registration.contactReasons,
          },
        ]
      : [];
  });
  const casedataTargets = CASEDATA_REQUEST_TARGET_LIST.map(({ namespace, displayName }) => ({
    namespace,
    displayName,
    system: SupportRequestSystem.CASE_DATA,
    contactReasons: [],
  }));
  return [...supportManagementTargets, ...casedataTargets];
};

/** How an uppdrag to the namespace is registered; a namespace that cannot receive one answers 400. */
export const supportRequestRegistration = async (apiService: ApiService, namespace: string, user: User): Promise<SupportRequestRegistration> => {
  assertHandoverTarget(namespace);
  const registration = await readRegistration(apiService, namespace, user);
  if (!registration) {
    throw new HttpException(400, `${namespace} has no single label ${SUPPORT_REQUEST_LABEL} and cannot receive uppdrag`);
  }
  return registration;
};
