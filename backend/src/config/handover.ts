import { HANDOVER_TARGETS, SUPPORTMANAGEMENT_NAMESPACE } from '@config';

import { HandoverInclude, HandoverSourceAction, HandoverSourceHandling } from '@/data-contracts/supportmanagement/data-contracts';

/** The namespaces from HANDOVER_TARGETS, in the order they are offered; NOT's own namespace is never one. */
export const HANDOVER_TARGET_NAMESPACES: readonly string[] = HANDOVER_TARGETS.filter(namespace => namespace !== SUPPORTMANAGEMENT_NAMESPACE);

export const isHandoverTarget = (namespace: string): boolean => HANDOVER_TARGET_NAMESPACES.includes(namespace);

/** A handed-over errand starts as a new errand in the namespace that receives it. */
export const HANDOVER_TARGET_STATUS = 'NEW';

/** The channel a handed-over errand arrives through, as in Draken. */
export const HANDOVER_TARGET_CHANNEL = 'WEB_UI';

/** Everything that can be copied is copied; choosing what to leave out is not offered. */
export const HANDOVER_INCLUDE: Required<HandoverInclude> = {
  stakeholders: true,
  externalTags: true,
  parameters: true,
  jsonParameters: true,
  attachments: true,
  businessRelated: true,
  escalationEmail: true,
  contactReasonDescription: true,
};

/** The errand handed over stays open in NOT and keeps its status. */
export const HANDOVER_SOURCE_HANDLING: HandoverSourceHandling = { action: HandoverSourceAction.RETAIN };

/** Topic of the internal conversation the handler's message starts on the errand handed over, as in Draken. */
export const HANDOVER_CONVERSATION_TOPIC = 'Överlämning';
