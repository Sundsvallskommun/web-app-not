import { MUNICIPALITY_ID } from '@config';

import {
  HANDOVER_CONVERSATION_TOPIC,
  HANDOVER_TARGET_CHANNEL,
  HANDOVER_TARGET_NAMESPACES,
  HANDOVER_TARGET_STATUS,
  handoverInclude,
  handoverSourceHandling,
  isHandoverTarget,
} from '@/config/handover';
import {
  CATEGORIZATION_ROOT,
  CLOSED_ERRAND_STATUSES,
  CLOSING_STATUS,
  namespaceConfigsPath,
  namespaceErrandsPath,
  namespaceMetadataPath,
  supportErrandsPath,
} from '@/config/supportmanagement';
import {
  Conversation,
  ConversationRequest,
  ConversationType,
  Errand,
  HandoverErrand,
  HandoverErrandRequest,
  HandoverPreview,
  HandoverPreviewRequest,
  MetadataResponse,
  NamespaceConfig,
} from '@/data-contracts/supportmanagement/data-contracts';
import { SupportHandoverInput, SupportHandoverPreviewInput } from '@/dtos/supportmanagement/support-handover.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportHandoverPreview, SupportHandoverResult, SupportHandoverTarget } from '@/responses/supportmanagement/support-handover.response';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

import { getEnrichedErrand } from './enriched-errand.service';
import { categorizationTree, findCategorizationRoot, nearestLabels, suggestLabel } from './handover-labels';
import { conversationMessageRequest } from './support-conversation.service';

/** The namespaces from HANDOVER_TARGETS that SupportManagement has, in the configured order, with their display names. */
export const listHandoverTargets = async (apiService: ApiService, user: User): Promise<SupportHandoverTarget[]> => {
  if (HANDOVER_TARGET_NAMESPACES.length === 0) {
    return [];
  }
  const { data: configs } = await apiService.get<NamespaceConfig[]>({
    url: namespaceConfigsPath(),
    params: { municipalityId: MUNICIPALITY_ID },
    sentBy: user,
  });
  return HANDOVER_TARGET_NAMESPACES.flatMap(namespace => {
    const config = configs.find(candidate => candidate.namespace === namespace);
    if (!config) {
      logger.warn(`Handover target ${namespace} has no namespace config in SupportManagement and is not offered`);
      return [];
    }
    return [{ namespace, displayName: config.displayName || namespace }];
  });
};

const assertHandoverTarget = (namespace: string): void => {
  if (!isHandoverTarget(namespace)) {
    throw new HttpException(400, `${namespace} is not a namespace errands can be handed over to`);
  }
};

/**
 * How the errand would be handed over, with no side effects. The labels are matched below the categorization roots of
 * both namespaces, so tags and other label sets are left out, and SupportManagement's matches are resolved in the target's
 * tree: a suggestion to preselect, or else the nearest labels to choose from.
 */
export const previewHandover = async (
  apiService: ApiService,
  errandId: string,
  { targetNamespace }: SupportHandoverPreviewInput,
  user: User,
): Promise<SupportHandoverPreview> => {
  assertHandoverTarget(targetNamespace);

  const { data: metadata } = await apiService.get<MetadataResponse>({ url: namespaceMetadataPath(targetNamespace), sentBy: user });
  const labelStructure = metadata.labels?.labelStructure ?? [];
  const root = findCategorizationRoot(labelStructure);

  const request: HandoverPreviewRequest = {
    targetNamespace,
    targetMunicipalityId: MUNICIPALITY_ID,
    sourceLabelRoot: CATEGORIZATION_ROOT,
    ...(root && { targetLabelRoot: root.resourcePath ?? root.resourceName }),
  };
  const { data: preview } = await apiService.post<HandoverPreview>({
    url: supportErrandsPath(errandId, 'handover', 'preview'),
    data: request,
    sentBy: user,
  });

  const tree = categorizationTree(labelStructure, root);
  const mappings = preview.mappingRequired?.labels.mappings ?? [];
  const suggestedLabel = suggestLabel(tree, mappings);
  const contactReason = preview.mappingRequired?.contactReason;
  const copyable = preview.directlyCopyable;

  return {
    labelTree: tree,
    ...(suggestedLabel && { suggestedLabel }),
    nearestLabels: suggestedLabel ? [] : nearestLabels(tree, mappings),
    contactReasons: contactReason?.candidates ?? [],
    ...(contactReason?.suggested && { suggestedContactReason: contactReason.suggested }),
    copied: {
      ...(copyable?.title && { title: copyable.title }),
      ...(copyable?.priority && { priority: copyable.priority }),
      stakeholderCount: copyable?.stakeholderCount ?? 0,
      externalTagCount: copyable?.externalTagCount ?? 0,
      attachmentCount: copyable?.attachmentCount ?? 0,
    },
    notCopyable: preview.notCopyable,
    warnings: preview.warnings,
  };
};

const conversationsOf = (namespace: string, errandId: string, ...subPaths: string[]): string =>
  namespaceErrandsPath(namespace, errandId, 'communication', 'conversations', ...subPaths);

const sameRelations = (conversation: Conversation, relationIds: string[]): boolean =>
  (conversation.relationIds ?? []).length === relationIds.length && relationIds.every(id => conversation.relationIds?.includes(id));

/** The new errand's internal handover conversation, started unless a handover before this one did. */
const findOrStartHandoverConversation = async (apiService: ApiService, namespace: string, errandId: string, relationIds: string[], user: User) => {
  const { data: conversations } = await apiService.get<Conversation[]>({ url: conversationsOf(namespace, errandId), sentBy: user });
  const existing = conversations.find(
    conversation =>
      conversation.type === ConversationType.INTERNAL &&
      conversation.topic === HANDOVER_CONVERSATION_TOPIC &&
      sameRelations(conversation, relationIds),
  );
  if (existing?.id) {
    return existing.id;
  }
  const request: ConversationRequest = { topic: HANDOVER_CONVERSATION_TOPIC, type: ConversationType.INTERNAL, relationIds };
  const res = await apiService.post<unknown>({ url: conversationsOf(namespace, errandId), data: request, sentBy: user });
  return idFromLocation(res.location);
};

/**
 * Writes the handler's message to the errand handed over, as Draken does. The errand already exists then, so a failure
 * is logged and reported, not thrown.
 */
const writeHandoverMessage = async (
  apiService: ApiService,
  namespace: string,
  errandId: string,
  relationId: string | undefined,
  content: string,
  user: User,
): Promise<boolean> => {
  try {
    const relationIds = relationId ? [relationId] : [];
    const conversationId = await findOrStartHandoverConversation(apiService, namespace, errandId, relationIds, user);
    if (!conversationId) {
      logger.error(`SupportManagement did not say where the handover conversation on ${namespace}/${errandId} was saved`);
      return false;
    }
    await apiService.post<unknown>({
      url: conversationsOf(namespace, errandId, conversationId, 'messages'),
      ...conversationMessageRequest({ content, attachmentIds: [] }),
      sentBy: user,
    });
    return true;
  } catch (error) {
    logger.error(`The handover message to ${namespace}/${errandId} could not be written`, error);
    return false;
  }
};

/** What a handover needs besides the handler's choices. */
interface HandoverRequestHeaders {
  idempotencyKey: string;
  /** The errand version the client read, e.g. `"3"`; required to close the errand. */
  ifMatch?: string;
}

const isClosed = (errand: Pick<Errand, 'status'>): boolean => !!errand.status && CLOSED_ERRAND_STATUSES.has(errand.status);

/** Refuses with 412 to close an errand changed since the client read it, as an errand update would. */
const assertVersion = (errand: Pick<Errand, 'version'>, ifMatch: string | undefined): void => {
  if (errand.version === undefined) {
    throw new HttpException(502, 'SupportManagement did not give the version of the errand');
  }
  if (ifMatch !== `"${String(errand.version)}"`) {
    throw new HttpException(412, 'The errand has changed since it was read; read it again and redo the handover');
  }
};

/**
 * Closes the errand when the handover left it open: SupportManagement does not close it when it was handed over to
 * the same namespace before, but answers with the errand it made then.
 */
const ensureClosed = async (apiService: ApiService, errandId: string, user: User): Promise<void> => {
  const { data: errand } = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  if (isClosed(errand)) return;
  await apiService.patch<unknown>({
    url: supportErrandsPath(errandId),
    data: { status: CLOSING_STATUS } satisfies Errand,
    headers: { 'If-Match': `"${String(errand.version)}"` },
    sentBy: user,
  });
};

/**
 * Hands the errand over to another namespace, which creates an errand of its own from it. NOT's errand is closed
 * (`closeErrand`), when handed over from the Mer menu, or stays open with its status, when an uppdrag is sent. The
 * idempotency key makes a retry return the errand already created. SupportManagement creates one errand per errand and
 * namespace: handing over to the same namespace again returns that one and ignores the new choices.
 */
export const handOverErrand = async (
  apiService: ApiService,
  errandId: string,
  { targetNamespace, closeErrand, shareAttachments, title, description, labelIds, contactReason, message }: SupportHandoverInput,
  { idempotencyKey, ifMatch }: HandoverRequestHeaders,
  user: User,
): Promise<SupportHandoverResult> => {
  assertHandoverTarget(targetNamespace);

  const { data: errand } = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  if (isClosed(errand)) {
    throw new HttpException(403, 'A closed errand cannot be handed over');
  }
  if (closeErrand) {
    assertVersion(errand, ifMatch);
  }

  const request: HandoverErrandRequest = {
    target: { namespace: targetNamespace, municipalityId: MUNICIPALITY_ID },
    mapping: {
      status: HANDOVER_TARGET_STATUS,
      labels: labelIds,
      channel: HANDOVER_TARGET_CHANNEL,
      ...(contactReason && { contactReason }),
    },
    ...((title ?? description) && { overrides: { ...(title && { title }), ...(description && { description }) } }),
    include: handoverInclude(shareAttachments),
    sourceHandling: handoverSourceHandling(closeErrand),
  };
  const { data: handedOver } = await apiService.post<HandoverErrand>({
    url: supportErrandsPath(errandId, 'handover', 'execute'),
    data: request,
    headers: { 'Idempotency-Key': idempotencyKey },
    sentBy: user,
  });
  const { newErrandId, newErrandNumber, relationId } = handedOver;
  if (!newErrandId || !newErrandNumber) {
    throw new HttpException(502, 'SupportManagement did not say which errand it created');
  }

  const messageSent = message ? await writeHandoverMessage(apiService, targetNamespace, newErrandId, relationId, message, user) : false;

  if (closeErrand) {
    await ensureClosed(apiService, errandId, user);
  }

  return {
    errandId: newErrandId,
    errandNumber: newErrandNumber,
    namespace: targetNamespace,
    ...(relationId && { relationId }),
    messageSent,
    // Closing changed the errand's version, so the client takes it on from here rather than have its next write refused.
    ...(closeErrand && { closedErrand: await getEnrichedErrand(apiService, errandId, user) }),
  };
};
