import { describe, expect, it } from 'vitest';

import { isProtectedIdentity } from './protected-identity';

describe('isProtectedIdentity', () => {
  it.each([undefined, null, '', 'N', 'nej', ' false ', '0'])('treats %j as not protected', value => {
    expect(isProtectedIdentity({ classified: value, protectedNR: value })).toBe(false);
  });

  it.each([
    ['classified', { classified: 'J', protectedNR: 'N' }],
    ['protectedNR', { classified: 'N', protectedNR: 'J' }],
    ['an unknown value', { classified: 'X' }],
  ])('treats a person as protected by %s', (_reason, citizen) => {
    expect(isProtectedIdentity(citizen)).toBe(true);
  });
});
