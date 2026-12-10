/** The kinds of measure NOT writes, by their measure type in the namespace's metadata. */
export enum SupportMeasureType {
  /** Att göra: the handler's own to-dos. */
  INTERNAL = 'INTERNAL',
  /** Åtgärd för kunden: for the errand's owners, later shown on Mina sidor. */
  EXTERNAL = 'EXTERNAL',
}

/** SupportManagement's life cycle of a measure; it refuses any other value. */
export enum SupportMeasureStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

/** SupportManagement requires every measure to name the role that added it, one of the namespace's roles. */
export const MEASURE_ADDED_BY_ROLE = 'HANDLER';
