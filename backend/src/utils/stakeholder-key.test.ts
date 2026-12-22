import { describe, expect, it } from 'vitest';

import { mockEmail, mockPhoneNumber } from '@/tests/helpers/mock-data';

import { STAKEHOLDER_KEY_PATTERN, stakeholderKey, withStakeholderKeys } from './stakeholder-key';

const stakeholder = {
  role: 'CONTACT',
  firstName: 'Kim',
  lastName: 'Kund',
  contactChannels: [
    { type: 'EMAIL', value: mockEmail },
    { type: 'PHONE', value: mockPhoneNumber },
  ],
  parameters: [{ key: 'title', values: ['Ordförande', 'Kassör'] }],
};

describe('stakeholderKey', () => {
  it('is a short hex key', () => {
    expect(stakeholderKey(stakeholder)).toMatch(STAKEHOLDER_KEY_PATTERN);
  });

  it('is the same however the stakeholder is ordered, or with fields left out instead of null', () => {
    const reordered = {
      parameters: [{ values: ['Kassör', 'Ordförande'], key: 'title' }],
      contactChannels: [
        { value: mockPhoneNumber, type: 'PHONE' },
        { value: mockEmail, type: 'EMAIL' },
      ],
      lastName: 'Kund',
      firstName: 'Kim',
      role: 'CONTACT',
      externalId: undefined,
      city: null,
    };

    expect(stakeholderKey(reordered as typeof stakeholder)).toBe(stakeholderKey(stakeholder));
  });

  it.each([
    ['role', { ...stakeholder, role: 'PRIMARY' }],
    ['name', { ...stakeholder, lastName: 'Kundsson' }],
    ['contact channel', { ...stakeholder, contactChannels: [{ type: 'EMAIL', value: mockEmail }] }],
  ])('changes when the %s does', (_case, changed) => {
    expect(stakeholderKey(changed)).not.toBe(stakeholderKey(stakeholder));
  });
});

describe('withStakeholderKeys', () => {
  it('adds the key of each stakeholder as stored, and leaves an errand without stakeholders as it is', () => {
    const errand = { id: 'errand', stakeholders: [stakeholder] };

    expect(withStakeholderKeys(errand).stakeholders).toEqual([{ ...stakeholder, stakeholderKey: stakeholderKey(stakeholder) }]);
    expect(withStakeholderKeys<{ id: string; stakeholders?: [] }>({ id: 'errand' })).toEqual({ id: 'errand' });
  });
});
