import { SupportErrandLabel, UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';

/**
 * Replaces the errand's labels. Each is sent by id and version only: the rest of a label is read-only, and sending it
 * whole, children included, floods the logs.
 */
export const relabeling = (labels: SupportErrandLabel[]): UpdateSupportErrandDto => ({
  labels: labels.flatMap(({ id, version }) => (id ? [{ id, version }] : [])),
});
