import { CLOSED_ERRAND_STATUSES } from '@/config/supportmanagement';
import { ConversationType, Errand, Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';

export type MessageKind = 'email' | 'sms' | 'webmessage';

/** What a rule may judge by. `errand` is the errand as saved. */
interface CommunicationWrite {
  errand: Pick<Errand, 'assignedUserId' | 'status' | 'channel'>;
  user: User;
}

export interface MessageSend extends CommunicationWrite {
  kind: MessageKind;
}

/** `type` is the conversation's type: the one asked for on a new conversation, the saved one for a message. */
export interface ConversationWrite extends CommunicationWrite {
  type: ConversationType | undefined;
  errand: Pick<Errand, 'assignedUserId' | 'status' | 'channel' | 'stakeholders'>;
}

/** The channels of errands from an e-service, the only ones a web message can reach. */
const E_SERVICE_CHANNELS: ReadonlySet<string> = new Set(['ESERVICE', 'ESERVICE_INTERNAL']);

/** Why the write may not be made, or undefined when this rule has nothing against it. */
type CommunicationRule = (write: CommunicationWrite) => string | undefined;

const errandIsOpen: CommunicationRule = ({ errand }) =>
  errand.status && CLOSED_ERRAND_STATUSES.has(errand.status) ? 'Messages cannot be sent on a closed errand' : undefined;

/** Anyone may write on an unassigned errand, as when answering from the queue; on an assigned one, only its handler. */
const handlerOrUnassigned: CommunicationRule = ({ errand, user }) =>
  errand.assignedUserId && errand.assignedUserId.toLowerCase() !== user.username.toLowerCase()
    ? "Only the errand's handler can send messages on it"
    : undefined;

/** Every message, conversation and conversation message written on an errand must pass all of these. */
const COMMUNICATION_RULES: readonly CommunicationRule[] = [errandIsOpen, handlerOrUnassigned];

/** Refuses the write with 403 and the first rule's reason, if any rule has one. */
const assertCommunicationAllowed = (write: CommunicationWrite): void => {
  const reason = COMMUNICATION_RULES.map(rule => rule(write)).find(Boolean);
  if (reason) {
    throw new HttpException(403, reason);
  }
};

/**
 * As assertCommunicationAllowed. A web message to an errand that did not come from an e-service is also refused, with
 * 409: SupportManagement would save it as sent, but it would reach no one.
 */
export const assertMessageAllowed = (send: MessageSend): void => {
  assertCommunicationAllowed(send);
  if (send.kind === 'webmessage' && !(send.errand.channel && E_SERVICE_CHANNELS.has(send.errand.channel))) {
    throw new HttpException(409, 'Web messages can only be sent on errands from an e-service');
  }
};

/** Every case owner with a partyId sees the errand and its external conversation on Mina sidor, as CaseStatus finds them: by role PRIMARY. */
const isReachableOwner = (stakeholder: Stakeholder): boolean => stakeholder.role === 'PRIMARY' && !!stakeholder.externalId;

/**
 * As assertCommunicationAllowed. An external conversation is held with the case owners on Mina sidor, so, as in Draken, it
 * is refused with 409 on an errand without a case owner with a partyId, or one from an internal e-service: SupportManagement
 * would save it, but no one outside would see it.
 */
export const assertConversationAllowed = (write: ConversationWrite): void => {
  assertCommunicationAllowed(write);
  if (write.type !== ConversationType.EXTERNAL) {
    return;
  }
  if (write.errand.channel === 'ESERVICE_INTERNAL') {
    throw new HttpException(409, 'External conversations cannot be held on errands from an internal e-service');
  }
  if (!write.errand.stakeholders?.some(isReachableOwner)) {
    throw new HttpException(409, 'External conversations need a case owner with a partyId on the errand');
  }
};
