import {
  NewSupportMeasureInput,
  SupportErrandVersionApiResponse,
  SupportMeasure,
  SupportMeasureAttachmentCreatedApiResponse,
  SupportMeasureListApiResponse,
  SupportMeasureWritten,
  SupportMeasureWrittenApiResponse,
  UpdateSupportMeasureInput,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const measuresPath = (errandId: string, ...subPaths: string[]): string =>
  [`supportmanagement/errands/${encodeURIComponent(errandId)}/measures`, ...subPaths.map(encodeURIComponent)].join('/');

/**
 * Every write takes the errand's version and resolves to the version after it: a measure write changes the errand's
 * version, and an errand changed since `version` was read refuses the write with 412.
 */
const ifMatch = (version: number) => ({ headers: { 'If-Match': `"${String(version)}"` } });

/** Fetches the errand's measures, to-dos and actions for the customer alike. */
export const getSupportMeasures = (errandId: string): Promise<SupportMeasure[]> =>
  apiService.get<SupportMeasureListApiResponse>(measuresPath(errandId)).then((res) => res.data.data);

export const createSupportMeasure = (
  errandId: string,
  version: number,
  input: NewSupportMeasureInput
): Promise<SupportMeasureWritten> =>
  apiService
    .post<SupportMeasureWrittenApiResponse>(measuresPath(errandId), input, ifMatch(version))
    .then((res) => res.data.data);

/** Send only the fields that change. */
export const updateSupportMeasure = (
  errandId: string,
  version: number,
  measureId: string,
  changes: UpdateSupportMeasureInput
): Promise<SupportMeasureWritten> =>
  apiService
    .patch<SupportMeasureWrittenApiResponse>(measuresPath(errandId, measureId), changes, ifMatch(version))
    .then((res) => res.data.data);

/** Resolves to the errand's version after the write. */
export const deleteSupportMeasure = (errandId: string, version: number, measureId: string): Promise<number> =>
  apiService
    .delete<SupportErrandVersionApiResponse>(measuresPath(errandId, measureId), ifMatch(version))
    .then((res) => res.data.data.errandVersion);

/** Saves the file on the errand, linked to the measure; resolves to the errand's version after the write. */
export const uploadSupportMeasureAttachment = (
  errandId: string,
  version: number,
  measureId: string,
  file: File
): Promise<number> => {
  const form = new FormData();
  form.append('file', file, file.name);
  // Not apiService's default application/json, which would make axios send the form as JSON.
  return apiService
    .post<SupportMeasureAttachmentCreatedApiResponse>(measuresPath(errandId, measureId, 'attachments'), form, {
      headers: { ...ifMatch(version).headers, 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data.data.errandVersion);
};

/** Unlinks the file from the measure; it stays on the errand. Resolves to the errand's version after the write. */
export const removeSupportMeasureAttachment = (
  errandId: string,
  version: number,
  measureId: string,
  attachmentId: string
): Promise<number> =>
  apiService
    .delete<SupportErrandVersionApiResponse>(
      measuresPath(errandId, measureId, 'attachments', attachmentId),
      ifMatch(version)
    )
    .then((res) => res.data.data.errandVersion);
