import { CLOSED_ERRAND_STATUSES } from '@/config/supportmanagement';
import { ConversationType, Errand, Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';

export type MessageKind = 'email' | 'sms' | 'webmessage';

/** `errand` is the errand as saved. */
interface CommunicationWrite {
  errand: Pick<Errand, 'status' | 'channel'>;
}

export interface MessageSend extends CommunicationWrite {
  kind: MessageKind;
  errand: Pick<Errand, 'status' | 'channel' | 'externalTags'>;
}

/** `type` is the conversation's type: the one asked for on a new conversation, the saved one for a message. */
export interface ConversationWrite extends CommunicationWrite {
  type: ConversationType | undefined;
  errand: Pick<Errand, 'status' | 'channel' | 'stakeholders'>;
}

/** The channels of errands from an e-service, the only ones a web message can reach. */
const E_SERVICE_CHANNELS: ReadonlySet<string> = new Set(['ESERVICE', 'ESERVICE_INTERNAL']);

/** The external tag holding the e-service's case id. */
const E_SERVICE_CASE_KEY = 'caseId';

/**
 * Every message, conversation and conversation message is refused with 403 on a closed errand. Anyone may write on an
 * open one, whoever its handler is.
 */
const assertCommunicationAllowed = ({ errand }: CommunicationWrite): void => {
  if (errand.status && CLOSED_ERRAND_STATUSES.has(errand.status)) {
    throw new HttpException(403, 'Messages cannot be sent on a closed errand');
  }
};

/** The e-service case the errand came from: SupportManagement sends a web message to it, and fails without it. */
const hasEServiceCase = ({ externalTags }: Pick<Errand, 'externalTags'>): boolean =>
  !!externalTags?.some(({ key, value }) => key === E_SERVICE_CASE_KEY && !!value);

/**
 * As assertCommunicationAllowed. A web message is also refused with 409 on an errand that did not come from an
 * e-service: one with neither an e-service channel, which picks the e-service, nor the e-service's case id. Without the
 * channel SupportManagement saves it as sent though it reaches no one, without the case id it answers 500.
 */
export const assertMessageAllowed = (send: MessageSend): void => {
  assertCommunicationAllowed(send);
  if (send.kind !== 'webmessage') {
    return;
  }
  if (!(send.errand.channel && E_SERVICE_CHANNELS.has(send.errand.channel))) {
    throw new HttpException(409, 'Web messages can only be sent on errands from an e-service');
  }
  if (!hasEServiceCase(send.errand)) {
    throw new HttpException(409, 'Web messages need the case id of the e-service the errand came from');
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
