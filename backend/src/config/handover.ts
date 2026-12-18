import { HANDOVER_TARGETS, SUPPORTMANAGEMENT_NAMESPACE } from '@config';

import { CLOSING_STATUS } from '@/config/supportmanagement';
import { HandoverInclude, HandoverSourceAction, HandoverSourceHandling } from '@/data-contracts/supportmanagement/data-contracts';

/** The namespaces from HANDOVER_TARGETS, in the order they are offered; NOT's own namespace is never one. */
export const HANDOVER_TARGET_NAMESPACES: readonly string[] = HANDOVER_TARGETS.filter(namespace => namespace !== SUPPORTMANAGEMENT_NAMESPACE);

export const isHandoverTarget = (namespace: string): boolean => HANDOVER_TARGET_NAMESPACES.includes(namespace);

/** A handed-over errand starts as a new errand in the namespace that receives it. */
export const HANDOVER_TARGET_STATUS = 'NEW';

/** The channel a handed-over errand arrives through, as in Draken. */
export const HANDOVER_TARGET_CHANNEL = 'WEB_UI';

/** Everything that can be copied is copied, except the attachments when the handler chooses not to share them. */
export const handoverInclude = (shareAttachments: boolean): Required<HandoverInclude> => ({
  stakeholders: true,
  externalTags: true,
  parameters: true,
  jsonParameters: true,
  businessRelated: true,
  escalationEmail: true,
  contactReasonDescription: true,
  attachments: shareAttachments,
});

/**
 * What becomes of NOT's errand: closed, when it is handed over from the Mer menu, or left open with its status, when
 * an uppdrag is sent. No closing comment: SupportManagement would save it as a note with an English subject.
 */
export const handoverSourceHandling = (closeErrand: boolean): HandoverSourceHandling =>
  closeErrand ? { action: HandoverSourceAction.CLOSE, status: CLOSING_STATUS } : { action: HandoverSourceAction.RETAIN };

/** Topic of the internal conversation the handler's message starts on the errand handed over, as in Draken. */
export const HANDOVER_CONVERSATION_TOPIC = 'Överlämning';
