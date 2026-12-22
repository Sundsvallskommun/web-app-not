import {
  EnrichedSupportErrand,
  EnrichedSupportErrandPriorityEnum,
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportConversation,
  SupportConversationIdentifierTypeEnum,
  SupportConversationMessage,
  SupportConversationMessageTypeEnum,
  SupportConversationTypeEnum,
  SupportMetadata,
  User,
} from '@data-contracts/backend/data-contracts';

/** An errand SupportManagement has stored: it has an id and the version it is at. */
export type StoredErrand = EnrichedSupportErrand & { id: string; errandNumber: string; version: number };

/** A conversation SupportManagement holds, with its messages. */
export type StoredConversation = SupportConversation & {
  id: string;
  type: SupportConversationTypeEnum;
  messages: SupportConversationMessage[];
};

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

/** The errand handed over to another verksamhet, as its relations list it. */
export const sampleHandover = (): ErrandRelation => ({
  id: '5d8e2f1a-3b4c-4d6e-8f90-1a2b3c4d5e6f',
  type: 'HANDOVER',
  direction: ErrandRelationDirectionEnum.OUTGOING,
  removable: false,
  related: {
    resourceId: '7c1d9e2b-4a5f-4b6c-9d8e-0f1a2b3c4d5e',
    type: 'case',
    service: 'supportmanagement',
    namespace: 'AOT',
  },
  relatedErrand: { errandNumber: 'KC-2020-000001' },
  relatedTitle: 'Nytt ärende',
});

/** The conversation with the handlers of the errand handed over to, where one of them has written. */
export const sampleHandoverConversation = (): StoredConversation => ({
  id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b',
  type: SupportConversationTypeEnum.INTERNAL,
  topic: 'Överlämning',
  relationIds: [sampleHandover().id],
  messages: [
    {
      id: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9',
      type: SupportConversationMessageTypeEnum.USER_CREATED,
      createdBy: { type: SupportConversationIdentifierTypeEnum.AdAccount, value: 'kol01kol' },
      senderName: 'Kollega Kollegasson',
      created: '2026-12-02T10:00:00Z',
      content: '<p>Vi tittar på det</p>',
    },
  ],
});
