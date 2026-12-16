import {
  EnrichedSupportErrand,
  EnrichedSupportErrandPriorityEnum,
  SupportMetadata,
  User,
} from '@data-contracts/backend/data-contracts';

/** An errand SupportManagement has stored: it has an id and the version it is at. */
export type StoredErrand = EnrichedSupportErrand & { id: string; errandNumber: string; version: number };

export const sampleUser: User = {
  name: 'Test Handläggare',
  firstName: 'Test',
  lastName: 'Handläggare',
  username: 'tes01han',
  email: 'test.handlaggare@example.com',
  permissions: { canEditSupportManagement: true },
};

export const sampleMetadata: SupportMetadata = {
  statuses: [
    { name: 'NEW', displayName: 'Ny' },
    { name: 'ONGOING', displayName: 'Pågående' },
    { name: 'SOLVED', displayName: 'Avslutat' },
  ],
};

/** An open errand, assigned to the sample user, at version 1. */
export const sampleErrand = (): StoredErrand => ({
  id: '0b3a5c1e-7f2d-4e8a-9c61-2d4f8e7a1b90',
  errandNumber: 'NOT-26115412',
  title: 'Nedskräpning vid återvinningsstation',
  status: 'ONGOING',
  priority: EnrichedSupportErrandPriorityEnum.MEDIUM,
  channel: 'PHONE',
  description: '<p>Ursprunglig beskrivning</p>',
  assignedUserId: sampleUser.username,
  reporterUserId: sampleUser.username,
  labels: [],
  stakeholders: [],
  parameters: [],
  measures: [],
  created: '2026-12-01T09:00:00Z',
  modified: '2026-12-01T09:00:00Z',
  touched: '2026-12-01T09:00:00Z',
  version: 1,
});
