import { EnrichedSupportErrand, SupportErrandLabel } from '@data-contracts/backend/data-contracts';

import { NEW_ERRAND_CHANNEL } from '../../../config/supportmanagement';

/**
 * What the handler can change on an errand, and only what is saved on the errand itself (`PATCH` of the errand).
 * Something saved through an endpoint of its own, such as notes, attachments or places (/places), belongs in
 * a form of its own: the Save button sends every changed field here in one errand update, and leaving the errand asks
 * first whenever this form is changed. Each field says how it is saved in `ERRAND_FIELD_CHANGES`.
 */
export interface ErrandFormValues {
  /** Rich text, as HTML. */
  description: string;
  labels: SupportErrandLabel[];
  /** "Inkom via". */
  channel: string;
}

export const toErrandFormValues = (errand?: EnrichedSupportErrand): ErrandFormValues => ({
  description: errand?.description ?? '',
  labels: errand?.labels ?? [],
  channel: errand ? (errand.channel ?? '') : NEW_ERRAND_CHANNEL,
});
