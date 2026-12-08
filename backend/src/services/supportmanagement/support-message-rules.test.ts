import { describe, expect, it } from 'vitest';

import { ConversationType } from '@/data-contracts/supportmanagement/data-contracts';
import { mockAdUsername, mockOrganizationPartyId, mockUser } from '@/tests/helpers/mock-data';

import { assertConversationAllowed, assertMessageAllowed, ConversationWrite, MessageKind, MessageSend } from './support-message-rules';

const allowed =
  (errand: MessageSend['errand'], kind: MessageKind = 'email') =>
  () => {
    assertMessageAllowed({ kind, errand, user: mockUser });
  };

describe('assertMessageAllowed', () => {
  it("lets the errand's handler send, whatever the case of the username", () => {
    expect(allowed({ status: 'ONGOING', assignedUserId: mockAdUsername.toUpperCase() })).not.toThrow();
  });

  it('lets anyone send on an unassigned errand', () => {
    expect(allowed({ status: 'NEW' })).not.toThrow();
  });

  it("refuses sending on someone else's errand", () => {
    expect(allowed({ status: 'ONGOING', assignedUserId: 'other01' })).toThrow(
      expect.objectContaining({ status: 403, message: "Only the errand's handler can send messages on it" }),
    );
  });

  it('refuses sending on a closed errand, also for its handler', () => {
    expect(allowed({ status: 'SOLVED', assignedUserId: mockAdUsername })).toThrow(
      expect.objectContaining({ status: 403, message: 'Messages cannot be sent on a closed errand' }),
    );
  });

  it.each(['ESERVICE', 'ESERVICE_INTERNAL'])('lets a web message go to an errand from an e-service (%s)', channel => {
    expect(allowed({ status: 'ONGOING', channel }, 'webmessage')).not.toThrow();
  });

  it.each(['PHONE', 'EMAIL', undefined])('refuses a web message to an errand from channel %s, which it would never reach', channel => {
    expect(allowed({ status: 'ONGOING', channel }, 'webmessage')).toThrow(
      expect.objectContaining({ status: 409, message: 'Web messages can only be sent on errands from an e-service' }),
    );
  });
});

describe('assertConversationAllowed', () => {
  const customer = { role: 'PRIMARY', externalId: mockOrganizationPartyId };

  const conversationAllowed = (errand: ConversationWrite['errand'], type: ConversationType | undefined) => () => {
    assertConversationAllowed({ type, errand, user: mockUser });
  };

  it('lets an external conversation be held with the errand customer', () => {
    expect(conversationAllowed({ status: 'ONGOING', stakeholders: [customer] }, ConversationType.EXTERNAL)).not.toThrow();
  });

  it('lets an external conversation be held when any case owner has a partyId, not only the first', () => {
    expect(conversationAllowed({ status: 'ONGOING', stakeholders: [{ role: 'PRIMARY' }, customer] }, ConversationType.EXTERNAL)).not.toThrow();
  });

  it.each([
    ['no stakeholders', undefined],
    ['a case owner without a partyId', [{ role: 'PRIMARY' }]],
    ['only a contact, no case owner', [{ role: 'CONTACT', externalId: mockOrganizationPartyId }]],
  ])('refuses an external conversation on an errand with %s', (_label, stakeholders) => {
    expect(conversationAllowed({ status: 'ONGOING', stakeholders }, ConversationType.EXTERNAL)).toThrow(
      expect.objectContaining({ status: 409, message: 'External conversations need a case owner with a partyId on the errand' }),
    );
  });

  it('refuses an external conversation on an errand from an internal e-service', () => {
    expect(conversationAllowed({ status: 'ONGOING', channel: 'ESERVICE_INTERNAL', stakeholders: [customer] }, ConversationType.EXTERNAL)).toThrow(
      expect.objectContaining({ status: 409 }),
    );
  });

  it('holds an internal conversation to the same rules as a message, and no others', () => {
    expect(conversationAllowed({ status: 'ONGOING' }, ConversationType.INTERNAL)).not.toThrow();
    expect(conversationAllowed({ status: 'SOLVED', stakeholders: [customer] }, ConversationType.EXTERNAL)).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });
});
