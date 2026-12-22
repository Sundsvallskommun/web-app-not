/**
 * The relation from NOT's errand to the errand a support request (uppdrag) created in another namespace. Registered in
 * Relations with its counter type `SUPPORT_REQUEST_FROM` ("Uppdrag skickat" / "Uppdrag från"), as HANDOVER is with
 * HANDOVER_FROM, so other systems can name it.
 */
export const SUPPORT_REQUEST_RELATION_TYPE = 'SUPPORT_REQUEST';

/**
 * External tag on the created errand holding the request's Idempotency-Key, so a retry finds the errand it made before,
 * whichever backend instance served the first try.
 */
export const SUPPORT_REQUEST_KEY_TAG = 'supportRequestKey';

/** Topic of the internal conversation the handler's message starts on the created errand. */
export const SUPPORT_REQUEST_CONVERSATION_TOPIC = 'Uppdrag';

/**
 * Resource name of the label ("Förfrågan från NOT") every uppdrag is categorized with in the namespace receiving it, in
 * place of a categorization the handler chooses. Each namespace's owners add it to their own label structure, wherever
 * it fits there; a namespace without exactly one is not offered for uppdrag.
 */
export const SUPPORT_REQUEST_LABEL = 'REQUEST_FROM_NOT';

/** The system an uppdrag's errand is created in, spelled as CaseStatus spells systems. */
export enum SupportRequestSystem {
  SUPPORT_MANAGEMENT = 'SUPPORT_MANAGEMENT',
  CASE_DATA = 'CASE_DATA',
}
