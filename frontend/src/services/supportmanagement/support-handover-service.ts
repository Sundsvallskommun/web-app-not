import {
  SupportHandoverInput,
  SupportHandoverPreview,
  SupportHandoverPreviewApiResponse,
  SupportHandoverPreviewInput,
  SupportHandoverResult,
  SupportHandoverResultApiResponse,
  SupportHandoverTarget,
  SupportHandoverTargetListApiResponse,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const handoverPath = (errandId: string, ...subPaths: string[]): string =>
  [`supportmanagement/errands/${encodeURIComponent(errandId)}/handover`, ...subPaths].join('/');

/** The namespaces an errand can be handed over to, in the order they are offered. */
export const getHandoverTargets = (): Promise<SupportHandoverTarget[]> =>
  apiService
    .get<SupportHandoverTargetListApiResponse>('supportmanagement/handover/targets')
    .then((res) => res.data.data);

/** How the errand would be handed over to the namespace, and what can be chosen for the new errand. Changes nothing. */
export const previewHandover = (errandId: string, targetNamespace: string): Promise<SupportHandoverPreview> =>
  apiService
    .post<SupportHandoverPreviewApiResponse>(handoverPath(errandId, 'preview'), {
      targetNamespace,
    } satisfies SupportHandoverPreviewInput)
    .then((res) => res.data.data);

/**
 * Hands the errand over. Send the same `idempotencyKey` again to retry the same handover: the errand already created is
 * returned rather than a second one. Closing the errand (`closeErrand`) takes the errand `version` the handler read; an
 * errand changed since refuses with 412.
 */
export const handOverErrand = (
  errandId: string,
  input: SupportHandoverInput,
  idempotencyKey: string,
  version?: number
): Promise<SupportHandoverResult> =>
  apiService
    .post<SupportHandoverResultApiResponse>(handoverPath(errandId), input, {
      headers: {
        'Idempotency-Key': idempotencyKey,
        ...(version !== undefined && { 'If-Match': `"${String(version)}"` }),
      },
    })
    .then((res) => res.data.data);
