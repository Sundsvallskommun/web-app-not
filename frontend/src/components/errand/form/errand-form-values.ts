import {
  EnrichedSupportErrand,
  EnrichedSupportStakeholder,
  SupportErrandLabel,
} from '@data-contracts/backend/data-contracts';

/** What the handler can change on an errand. */
export interface ErrandFormValues {
  /** Rich text, as HTML. */
  description: string;
  labels: SupportErrandLabel[];
  /** May hold person numbers, which are for display only: they must never be saved on the errand. */
  stakeholders: EnrichedSupportStakeholder[];
}

export const toErrandFormValues = (errand?: EnrichedSupportErrand): ErrandFormValues => ({
  description: errand?.description ?? '',
  labels: errand?.labels ?? [],
  stakeholders: errand?.stakeholders ?? [],
});
