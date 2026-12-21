import {
  SupportRequestInput,
  SupportRequestResult,
  SupportRequestResultApiResponse,
  SupportRequestTarget,
  SupportRequestTargetListApiResponse,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** The namespaces an uppdrag can go to, those with the uppdrag label, in the order they are offered. */
export const getSupportRequestTargets = (): Promise<SupportRequestTarget[]> =>
  apiService
    .get<SupportRequestTargetListApiResponse>('supportmanagement/support-requests/targets')
    .then((res) => res.data.data);

/**
 * Sends an uppdrag: an errand in another namespace with the chosen stakeholders and attachments. Send the same
 * `idempotencyKey` again to retry it: the errand already created is finished and returned rather than a second one made.
 * The stakeholders are chosen by position, so the errand `version` they were read at goes with them; 412 when it moved.
 */
export const sendSupportRequest = (
  errandId: string,
  input: SupportRequestInput,
  idempotencyKey: string,
  version: number
): Promise<SupportRequestResult> =>
  apiService
    .post<SupportRequestResultApiResponse>(
      `supportmanagement/errands/${encodeURIComponent(errandId)}/support-requests`,
      input,
      { headers: { 'Idempotency-Key': idempotencyKey, 'If-Match': `"${String(version)}"` } }
    )
    .then((res) => res.data.data);
