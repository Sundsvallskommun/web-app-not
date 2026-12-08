import { describe, expect, it } from 'vitest';

import { mockAdUsername, mockUser } from '@/tests/helpers/mock-data';

import { assertMessageAllowed, MessageKind, MessageSend } from './support-message-rules';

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
