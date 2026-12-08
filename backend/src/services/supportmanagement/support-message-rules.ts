import { CLOSED_ERRAND_STATUSES } from '@/config/supportmanagement';
import { Errand } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';

export type MessageKind = 'email' | 'sms' | 'webmessage';

/** What a rule may judge by. `errand` is the errand as saved. */
export interface MessageSend {
  kind: MessageKind;
  errand: Pick<Errand, 'assignedUserId' | 'status' | 'channel'>;
  user: User;
}

/** The channels of errands from an e-service, the only ones a web message can reach. */
const E_SERVICE_CHANNELS: ReadonlySet<string> = new Set(['ESERVICE', 'ESERVICE_INTERNAL']);

/** Why the message may not be sent, or undefined when this rule has nothing against it. */
type MessageRule = (send: MessageSend) => string | undefined;

const errandIsOpen: MessageRule = ({ errand }) =>
  errand.status && CLOSED_ERRAND_STATUSES.has(errand.status) ? 'Messages cannot be sent on a closed errand' : undefined;

/** Anyone may write on an unassigned errand, as when answering from the queue; on an assigned one, only its handler. */
const handlerOrUnassigned: MessageRule = ({ errand, user }) =>
  errand.assignedUserId && errand.assignedUserId.toLowerCase() !== user.username.toLowerCase()
    ? "Only the errand's handler can send messages on it"
    : undefined;

/** Every message sent on an errand must pass all of these. */
const MESSAGE_RULES: readonly MessageRule[] = [errandIsOpen, handlerOrUnassigned];

/**
 * Refuses the message with 403 and the first rule's reason, if any rule has one. A web message to an errand that did
 * not come from an e-service is refused with 409: SupportManagement would save it as sent, but it would reach no one.
 */
export const assertMessageAllowed = (send: MessageSend): void => {
  const reason = MESSAGE_RULES.map(rule => rule(send)).find(Boolean);
  if (reason) {
    throw new HttpException(403, reason);
  }
  if (send.kind === 'webmessage' && !(send.errand.channel && E_SERVICE_CHANNELS.has(send.errand.channel))) {
    throw new HttpException(409, 'Web messages can only be sent on errands from an e-service');
  }
};
