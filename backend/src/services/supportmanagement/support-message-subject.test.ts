import { describe, expect, it } from 'vitest';

import { errandSubject } from './support-message-subject';

const NUMBER = 'KC-2020-000001';

describe('errandSubject', () => {
  it('puts the errand number first', () => {
    expect(errandSubject('Fråga om bygglov', NUMBER)).toBe(`Ärende #${NUMBER} – Fråga om bygglov`);
  });

  it.each([`Sv: Ärende #${NUMBER} – Fråga`, `RE: Ärende #${NUMBER}`])('keeps a subject that already leads with it: %s', subject => {
    expect(errandSubject(subject, NUMBER)).toBe(subject);
  });

  it.each(['Faktura #12', `Faktura #12 och #${NUMBER}`, `Ärende #${NUMBER}-2`, `Ärende #${NUMBER})`])(
    "adds it when the first # isn't the errand number: %s",
    subject => {
      expect(errandSubject(subject, NUMBER)).toBe(`Ärende #${NUMBER} – ${subject}`);
    },
  );

  it('cuts the subject to the length SupportManagement keeps, keeping the number', () => {
    const subject = errandSubject('x'.repeat(255), NUMBER);

    expect(subject).toHaveLength(255);
    expect(subject.startsWith(`Ärende #${NUMBER} – `)).toBe(true);
  });

  it('leaves the subject as it is when the errand has no number', () => {
    expect(errandSubject('Fråga', undefined)).toBe('Fråga');
  });
});
