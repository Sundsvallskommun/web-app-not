import { HANDOVER_TARGET_CHANNEL, HANDOVER_TARGET_STATUS } from '@/config/handover';
import { SUPPORT_REQUEST_CONVERSATION_TOPIC, SUPPORT_REQUEST_KEY_TAG } from '@/config/support-request';
import { namespaceErrandsPath, supportErrandsPath } from '@/config/supportmanagement';
import { Errand, ErrandAttachment, PageErrand, Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportRequestInput } from '@/dtos/supportmanagement/support-request.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportRequestResult } from '@/responses/supportmanagement/support-request.response';
import ApiService from '@/services/api.service';
import { ensureSupportRequestRelation } from '@/services/relations/relations.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';
import { stakeholderKey } from '@/utils/stakeholder-key';

import { copyAttachments, StoredAttachment } from './attachment-copy';
import { withoutOrganizationNumberParameters } from './organization-number-parameters';
import { placeParameters, placesFromParameters } from './place-parameters';
import { writeRelatedErrandMessage } from './related-errand-conversation';
import { assertVersion, isClosed } from './support-handover.service';
import { supportRequestRegistration } from './support-request-targets';

/** What a support request needs besides the handler's choices. */
export interface SupportRequestHeaders {
  idempotencyKey: string;
  /** The errand version the client read, e.g. `"3"`: what is copied from the errand is what the handler saw. */
  ifMatch: string;
}

/** The stakeholders with the chosen keys, in the order chosen; a key the errand does not have answers 400. */
const chosenStakeholders = (errand: Errand, keys: string[]): Stakeholder[] => {
  const stakeholders = errand.stakeholders ?? [];
  return keys.map(key => {
    const stakeholder = stakeholders.find(candidate => stakeholderKey(candidate) === key);
    if (!stakeholder) {
      throw new HttpException(400, `The errand has no stakeholder with key ${key}`);
    }
    return stakeholder;
  });
};

/** The chosen attachments, in the order chosen; one the errand does not have answers 400. */
const chosenAttachments = (attachments: ErrandAttachment[], ids: string[]): StoredAttachment[] =>
  ids.map(id => {
    const attachment = attachments.find(candidate => candidate.id === id);
    if (!attachment) {
      throw new HttpException(400, `The errand has no attachment ${id}`);
    }
    return { ...attachment, id };
  });

/** The errand an earlier try of the same request created, found by the key it was tagged with. */
const findCreatedErrand = async (apiService: ApiService, namespace: string, idempotencyKey: string, user: User): Promise<Errand | undefined> => {
  const filter = `exists(externalTags.key:'${SUPPORT_REQUEST_KEY_TAG}' and externalTags.value:'${idempotencyKey}')`;
  const { data } = await apiService.get<PageErrand>({ url: namespaceErrandsPath(namespace), params: { filter, size: 1 }, sentBy: user });
  return data.content?.[0];
};

/** The created errand read back for its number; only its id when it cannot be read, as it exists all the same. */
const readCreatedErrand = async (apiService: ApiService, namespace: string, createdId: string, user: User): Promise<Errand> => {
  try {
    const { data } = await apiService.get<Errand>({ url: namespaceErrandsPath(namespace, createdId), sentBy: user });
    return { ...data, id: data.id ?? createdId };
  } catch (error) {
    logger.error(`The uppdrag errand ${namespace}/${createdId} was created but could not be read back`, error);
    return { id: createdId };
  }
};

/** Creates the errand in the target namespace, tagged with the key, and reads it back for its number. */
const createErrand = async (
  apiService: ApiService,
  errand: Errand,
  { targetNamespace, title, description, contactReason, includePlaces }: SupportRequestInput,
  labelIds: string[],
  stakeholders: Stakeholder[],
  idempotencyKey: string,
  user: User,
): Promise<Errand> => {
  const newDescription = description ?? errand.description;
  const places = includePlaces ? placesFromParameters(errand.parameters ?? []) : [];
  const newErrand: Errand = {
    title,
    ...(newDescription && { description: newDescription }),
    ...(errand.priority && { priority: errand.priority }),
    status: HANDOVER_TARGET_STATUS,
    channel: HANDOVER_TARGET_CHANNEL,
    reporterUserId: user.username,
    labels: labelIds.map(id => ({ id })),
    ...(contactReason && { contactReason }),
    stakeholders: withoutOrganizationNumberParameters(stakeholders),
    ...(places.length > 0 && { parameters: placeParameters(places) }),
    externalTags: [{ key: SUPPORT_REQUEST_KEY_TAG, value: idempotencyKey }],
  };
  const created = await apiService.post<unknown>({ url: namespaceErrandsPath(targetNamespace), data: newErrand, sentBy: user });
  const createdId = idFromLocation(created.location);
  if (!createdId) {
    logger.error(
      `An uppdrag errand may have been created in ${targetNamespace} without a location; its tag ${SUPPORT_REQUEST_KEY_TAG} is ${idempotencyKey}`,
    );
    throw new HttpException(502, 'SupportManagement did not say where the new errand is');
  }
  return readCreatedErrand(apiService, targetNamespace, createdId, user);
};

/** The relation's id, or undefined when it could not be made: the errand exists all the same. */
const relateCreatedErrand = async (
  apiService: ApiService,
  errandId: string,
  target: { namespace: string; errandId: string },
  user: User,
): Promise<string | undefined> => {
  try {
    return await ensureSupportRequestRelation(apiService, errandId, target, user);
  } catch (error) {
    logger.error(`The uppdrag errand ${target.namespace}/${target.errandId} could not be related to ${errandId}`, error);
    return undefined;
  }
};

/** One line for whoever later asks where an uppdrag went: what was created, and what did not go with it. */
const logIncomplete = (errandId: string, result: SupportRequestResult, messageWanted: boolean, idempotencyKey: string): void => {
  const missing = [
    ...(result.errandNumber ? [] : ['errand number']),
    ...(result.relationId ? [] : ['relation']),
    ...(result.failedAttachmentIds.length > 0 ? [`attachments ${result.failedAttachmentIds.join(', ')}`] : []),
    ...(messageWanted && !result.messageSent ? ['message'] : []),
  ];
  if (missing.length === 0) return;
  logger.error(
    `Uppdrag from ${errandId} created ${result.namespace}/${result.errandId} (${result.errandNumber ?? 'no number'}) ` +
      `without: ${missing.join('; ')}. Idempotency-Key ${idempotencyKey}`,
  );
};

/**
 * Sends an uppdrag: creates an errand in another namespace, categorized with its uppdrag label (SUPPORT_REQUEST_LABEL)
 * and holding the chosen stakeholders and attachments, and its places when asked, relates NOT's
 * errand to it (SUPPORT_REQUEST) and writes the handler's message there. NOT's errand stays open and unchanged, and any
 * number of uppdrag may go to the same namespace.
 *
 * Once the errand is created nothing is undone or thrown: a missing number, relation, file or message is reported in
 * the result and logged. A retry with the same Idempotency-Key (after a lost response) finds the errand made before and
 * finishes what the first try left undone: the relation, the attachments not copied yet, and the message unless its
 * conversation was started.
 */
export const sendSupportRequest = async (
  apiService: ApiService,
  errandId: string,
  input: SupportRequestInput,
  { idempotencyKey, ifMatch }: SupportRequestHeaders,
  user: User,
): Promise<SupportRequestResult> => {
  const { targetNamespace, stakeholderKeys, attachmentIds, message } = input;

  const [{ labelIds }, { data: errand }, { data: attachments }] = await Promise.all([
    supportRequestRegistration(apiService, targetNamespace, user),
    apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user }),
    attachmentIds.length > 0
      ? apiService.get<ErrandAttachment[]>({ url: supportErrandsPath(errandId, 'attachments'), sentBy: user })
      : Promise.resolve({ data: [] }),
  ]);
  if (isClosed(errand)) {
    throw new HttpException(403, 'No uppdrag can be sent from a closed errand');
  }
  assertVersion(errand, ifMatch);
  const stakeholders = chosenStakeholders(errand, stakeholderKeys);
  const files = chosenAttachments(attachments, attachmentIds);

  const earlier = await findCreatedErrand(apiService, targetNamespace, idempotencyKey, user);
  const created = earlier ?? (await createErrand(apiService, errand, input, labelIds, stakeholders, idempotencyKey, user));
  if (!created.id) {
    throw new HttpException(502, 'SupportManagement did not give the id of the new errand');
  }
  const target = { namespace: targetNamespace, errandId: created.id };

  // The errand exists from here: what fails is reported and logged, never thrown, so the handler learns what to do by hand.
  const relationId = await relateCreatedErrand(apiService, errandId, target, user);
  const failedAttachmentIds = await copyAttachments(apiService, errandId, files, target, user);
  const messageSent = message
    ? await writeRelatedErrandMessage(
        apiService,
        { ...target, relationId, topic: SUPPORT_REQUEST_CONVERSATION_TOPIC, content: message, skipIfFound: !!earlier },
        user,
      )
    : false;

  const result: SupportRequestResult = {
    errandId: created.id,
    ...(created.errandNumber && { errandNumber: created.errandNumber }),
    namespace: targetNamespace,
    ...(relationId && { relationId }),
    failedAttachmentIds,
    messageSent,
  };
  logIncomplete(errandId, result, !!message, idempotencyKey);
  return result;
};
