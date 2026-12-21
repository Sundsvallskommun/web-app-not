import { EnrichedSupportErrand, EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';

import { isPrimary } from '../../details/stakeholders/stakeholder-helpers';
import { NewMessageType } from './message-helpers';

type ErrandChannels = Pick<EnrichedSupportErrand, 'channel' | 'externalTags' | 'stakeholders'>;

const E_SERVICE_CHANNELS: ReadonlySet<string> = new Set(['ESERVICE', 'ESERVICE_INTERNAL']);

/** The case owners' party ids: those who see the errand, and its conversation, on Mina sidor. */
export const ownerPartyIds = (stakeholders: EnrichedSupportStakeholder[] = []): string[] =>
  stakeholders.flatMap((stakeholder) =>
    isPrimary(stakeholder) && stakeholder.externalId ? [stakeholder.externalId] : []
  );

/**
 * Whether a web message reaches the e-service the errand came from: the channel says which e-service, the case id
 * which case in it. Kept in step with assertMessageAllowed (backend/src/services/supportmanagement/support-message-rules.ts).
 */
export const reachesEService = ({ channel, externalTags }: ErrandChannels): boolean =>
  !!channel && E_SERVICE_CHANNELS.has(channel) && !!externalTags?.some(({ key, value }) => key === 'caseId' && !!value);

/**
 * Whether a message on Mina sidor reaches anyone: a case owner with a party id, on an errand not from an internal
 * e-service, whose submitter is an employee. Kept in step with assertConversationAllowed (same file).
 */
export const reachesMinaSidor = (errand: ErrandChannels): boolean =>
  errand.channel !== 'ESERVICE_INTERNAL' && ownerPartyIds(errand.stakeholders).length > 0;

/** The channels a new message can go through on the errand, in the order offered; a related errand only when it has one. */
export const newMessageTypes = (errand: ErrandChannels, hasRelatedErrands = false): NewMessageType[] => [
  'EMAIL',
  ...(reachesMinaSidor(errand) ? (['MINA_SIDOR'] as const) : []),
  ...(reachesEService(errand) ? (['WEB_MESSAGE'] as const) : []),
  'SMS',
  ...(hasRelatedErrands ? (['RELATED_ERRAND'] as const) : []),
];
