import { describe, expect, it } from 'vitest';

import { ConversationType } from '@/data-contracts/supportmanagement/data-contracts';
import { mockOrganizationPartyId } from '@/tests/helpers/mock-data';

import { assertConversationAllowed, assertMessageAllowed, ConversationWrite, MessageKind, MessageSend } from './support-message-rules';

const allowed =
  (errand: MessageSend['errand'], kind: MessageKind = 'email') =>
  () => {
    assertMessageAllowed({ kind, errand });
  };

describe('assertMessageAllowed', () => {
  it.each(['NEW', 'ONGOING'])('lets anyone send on an open errand (%s), whoever its handler is', status => {
    expect(allowed({ status })).not.toThrow();
  });

  it('refuses sending on a closed errand', () => {
    expect(allowed({ status: 'SOLVED' })).toThrow(expect.objectContaining({ status: 403, message: 'Messages cannot be sent on a closed errand' }));
  });

  const eServiceCase = [{ key: 'caseId', value: '1234' }];

  it.each(['ESERVICE', 'ESERVICE_INTERNAL'])('lets a web message go to an errand from an e-service (%s)', channel => {
    expect(allowed({ status: 'ONGOING', channel, externalTags: eServiceCase }, 'webmessage')).not.toThrow();
  });

  it.each(['PHONE', 'EMAIL', undefined])('refuses a web message to an errand from channel %s, which it would never reach', channel => {
    expect(allowed({ status: 'ONGOING', channel, externalTags: eServiceCase }, 'webmessage')).toThrow(
      expect.objectContaining({ status: 409, message: 'Web messages can only be sent on errands from an e-service' }),
    );
  });

  it.each([
    ['no external tags', undefined],
    ['no case id', [{ key: 'familyId', value: '1234' }]],
    ['an empty case id', [{ key: 'caseId', value: '' }]],
  ])('refuses a web message to an e-service errand with %s, such as one given the channel by hand', (_case, externalTags) => {
    expect(allowed({ status: 'ONGOING', channel: 'ESERVICE', externalTags }, 'webmessage')).toThrow(
      expect.objectContaining({ status: 409, message: 'Web messages need the case id of the e-service the errand came from' }),
    );
  });
});

describe('assertConversationAllowed', () => {
  const customer = { role: 'PRIMARY', externalId: mockOrganizationPartyId };

  const conversationAllowed = (errand: ConversationWrite['errand'], type: ConversationType | undefined) => () => {
    assertConversationAllowed({ type, errand });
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
