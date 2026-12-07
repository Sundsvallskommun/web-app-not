import { describe, expect, it } from 'vitest';

import { Priority } from '@/data-contracts/supportmanagement/data-contracts';
import { mockAdUsername, mockUser } from '@/tests/helpers/mock-data';

import { assertErrandUpdateAllowed, ErrandUpdate, needsErrandForRules } from './errand-update-rules';

const mine = { assignedUserId: mockAdUsername, priority: Priority.MEDIUM, status: 'ONGOING' };
const someoneElses = { assignedUserId: 'other01', priority: Priority.MEDIUM, status: 'ONGOING' };
const unassigned = { priority: Priority.MEDIUM, status: 'NEW' };

const allowed = (errand: ErrandUpdate['errand'], changes: ErrandUpdate['changes']) => () => {
  assertErrandUpdateAllowed({ errand, changes, user: mockUser });
};

describe('assertErrandUpdateAllowed', () => {
  describe('priority', () => {
    it("lets the errand's handler change it, whatever the case of the username", () => {
      expect(allowed({ ...mine, assignedUserId: mockAdUsername.toUpperCase() }, { priority: Priority.HIGH })).not.toThrow();
    });

    it.each([
      ["someone else's errand", someoneElses],
      ['an unassigned errand', unassigned],
    ])('refuses a change on %s', (_label, errand) => {
      expect(allowed(errand, { priority: Priority.HIGH })).toThrow(
        expect.objectContaining({ status: 403, message: "Only the errand's handler can change its priority" }),
      );
    });

    it('allows sending the priority the errand already has', () => {
      expect(allowed(someoneElses, { priority: Priority.MEDIUM })).not.toThrow();
    });
  });

  describe('status', () => {
    it("lets the errand's handler change it", () => {
      expect(allowed(mine, { status: 'SOLVED' })).not.toThrow();
    });

    it.each([
      ["someone else's errand", someoneElses, 'PENDING'],
      ['an unassigned errand', unassigned, 'ONGOING'],
    ])('refuses a change on %s', (_label, errand, status) => {
      expect(allowed(errand, { status })).toThrow(
        expect.objectContaining({ status: 403, message: "Only the errand's handler can change its status" }),
      );
    });

    it('lets anyone start a new errand by assigning it', () => {
      expect(allowed(unassigned, { assignedUserId: mockAdUsername, status: 'ONGOING' })).not.toThrow();
      expect(allowed({ ...someoneElses, status: 'NEW' }, { assignedUserId: mockAdUsername, status: 'ONGOING' })).not.toThrow();
    });

    it('does not let assigning carry any other status change', () => {
      expect(allowed(someoneElses, { assignedUserId: mockAdUsername, status: 'SOLVED' })).toThrow(expect.objectContaining({ status: 403 }));
    });

    it('lets anyone reopen a closed errand, but only to ONGOING', () => {
      const closed = { ...someoneElses, status: 'SOLVED' };
      expect(allowed(closed, { status: 'ONGOING' })).not.toThrow();
      expect(allowed(closed, { status: 'PENDING' })).toThrow(expect.objectContaining({ status: 403 }));
    });
  });

  it('allows updates that change neither', () => {
    expect(allowed(someoneElses, { title: 'Ny titel' })).not.toThrow();
  });
});

describe('needsErrandForRules', () => {
  it('reads the errand only when the priority or status is sent', () => {
    expect(needsErrandForRules({ priority: Priority.LOW })).toBe(true);
    expect(needsErrandForRules({ status: 'ONGOING' })).toBe(true);
    expect(needsErrandForRules({ title: 'Ny titel' })).toBe(false);
  });
});
