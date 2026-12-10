import { MEASURE_ADDED_BY_ROLE, SupportMeasureStatus } from '@/config/support-measures';
import { CLOSED_ERRAND_STATUSES, supportErrandsPath } from '@/config/supportmanagement';
import { Errand, Measure } from '@/data-contracts/supportmanagement/data-contracts';
import { NewSupportMeasureInput, UpdateSupportMeasureInput } from '@/dtos/supportmanagement/support-measure.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportErrandVersion, SupportMeasureAttachmentCreated, SupportMeasureWritten } from '@/responses/supportmanagement/support-measure.response';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

/** A write to one of the errand's measures. `ifMatch` is the errand version the client read, e.g. `"3"`. */
export interface MeasureWrite {
  apiService: ApiService;
  errandId: string;
  ifMatch: string;
  user: User;
}

const measuresPath = (errandId: string, ...subPaths: string[]): string => supportErrandsPath(errandId, 'measures', ...subPaths);

const getErrand = async (apiService: ApiService, errandId: string, user: User): Promise<Errand> => {
  const res = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  return res.data;
};

/**
 * Anyone may write measures on an open errand, whoever its handler is; a closed errand gives 403. Every measure write
 * bumps the errand's version, so the errand's version also guards its measures: an errand changed since the client
 * read it gives 412, as an errand update would, and the client never takes on a version holding someone else's change.
 */
const assertWritable = async ({ apiService, errandId, ifMatch, user }: MeasureWrite): Promise<void> => {
  const { status, version } = await getErrand(apiService, errandId, user);
  if (status && CLOSED_ERRAND_STATUSES.has(status)) {
    throw new HttpException(403, 'Measures on a closed errand cannot be added, changed or removed');
  }
  if (version === undefined) {
    throw new HttpException(502, 'SupportManagement did not give the version of the errand');
  }
  if (ifMatch !== `"${String(version)}"`) {
    throw new HttpException(412, 'The errand has changed since it was read; read it again and redo the change');
  }
};

/** The errand's version after the write, for the client's next write. */
const errandVersionNow = async ({ apiService, errandId, user }: MeasureWrite): Promise<number> => {
  const { version } = await getErrand(apiService, errandId, user);
  if (version === undefined) {
    throw new HttpException(502, 'SupportManagement did not give the version of the errand');
  }
  return version;
};

/**
 * SupportManagement does not set `completedAt` itself, and ignores a null, so it cannot be cleared: it is set on each
 * completion and is only meaningful while the status is COMPLETED.
 */
const completedAtFor = (status?: `${SupportMeasureStatus}`): string | undefined =>
  status === SupportMeasureStatus.COMPLETED ? new Date().toISOString() : undefined;

/** Every type of measure, each with its files. */
export const listSupportMeasures = async (apiService: ApiService, errandId: string, user: User): Promise<Measure[]> => {
  const res = await apiService.get<Measure[]>({ url: measuresPath(errandId), sentBy: user });
  return res.data;
};

/**
 * The errand with its measures' files. SupportManagement leaves them out of the errand, and only the measure resource
 * has them. An errand without measures needs no extra call; if the call fails, the measures are kept without files.
 */
export const withMeasureFiles = async <ErrandType extends { id?: string; measures?: Measure[] }>(
  apiService: ApiService,
  errand: ErrandType,
  user: User,
): Promise<ErrandType> => {
  if (!errand.id || !errand.measures?.length) {
    return errand;
  }
  try {
    return { ...errand, measures: await listSupportMeasures(apiService, errand.id, user) };
  } catch (error) {
    logger.warn(`Failed to read the files of the measures of an errand: ${error instanceof Error ? error.message : String(error)}`);
    return errand;
  }
};

/** Adds the measure as the user, in the role every NOT measure is added by. */
export const createSupportMeasure = async (write: MeasureWrite, input: NewSupportMeasureInput): Promise<SupportMeasureWritten> => {
  const { apiService, errandId, user } = write;
  await assertWritable(write);

  const status = input.status ?? SupportMeasureStatus.ACTIVE;
  const data: Measure = {
    type: input.type,
    title: input.title,
    description: input.description,
    dueAt: input.dueAt,
    responsibleUser: input.responsibleUser,
    status,
    completedAt: completedAtFor(status),
    addedByUser: user.username,
    addedByRole: MEASURE_ADDED_BY_ROLE,
  };
  const res = await apiService.post<unknown>({ url: measuresPath(errandId), data, sentBy: user });

  const measureId = idFromLocation(res.location);
  if (!measureId) {
    throw new HttpException(502, 'SupportManagement did not say where the measure was saved');
  }
  const [measure, errandVersion] = await Promise.all([
    apiService.get<Measure>({ url: measuresPath(errandId, measureId), sentBy: user }),
    errandVersionNow(write),
  ]);
  return { measure: measure.data, errandVersion };
};

export const updateSupportMeasure = async (
  write: MeasureWrite,
  measureId: string,
  input: UpdateSupportMeasureInput,
): Promise<SupportMeasureWritten> => {
  const { apiService, errandId, user } = write;
  await assertWritable(write);

  const data: Measure = {
    title: input.title,
    description: input.description,
    dueAt: input.dueAt,
    responsibleUser: input.responsibleUser,
    status: input.status,
    completedAt: completedAtFor(input.status),
  };
  const res = await apiService.patch<Measure>({ url: measuresPath(errandId, measureId), data, sentBy: user });
  return { measure: res.data, errandVersion: await errandVersionNow(write) };
};

/** Files linked to the measure stay on the errand. */
export const deleteSupportMeasure = async (write: MeasureWrite, measureId: string): Promise<SupportErrandVersion> => {
  const { apiService, errandId, user } = write;
  await assertWritable(write);

  await apiService.delete<unknown>({ url: measuresPath(errandId, measureId), sentBy: user });
  return { errandVersion: await errandVersionNow(write) };
};

/** Saves the file on the errand, linked to the measure. */
export const uploadSupportMeasureAttachment = async (
  write: MeasureWrite,
  measureId: string,
  file: Express.Multer.File,
): Promise<SupportMeasureAttachmentCreated> => {
  const { apiService, errandId, user } = write;
  await assertWritable(write);

  const form = new FormData();
  form.append('attachment', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  const res = await apiService.post<unknown>({
    url: measuresPath(errandId, measureId, 'attachments'),
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
    sentBy: user,
  });

  const id = idFromLocation(res.location);
  if (!id) {
    throw new HttpException(502, 'SupportManagement did not say where the attachment was saved');
  }
  return { id, errandVersion: await errandVersionNow(write) };
};

/**
 * Only unlinks the file, as Draken does: it stays on the errand and is deleted under Bilagor. Deleting it here could
 * fail halfway, e.g. on a file sent in a message, which SupportManagement cannot delete.
 */
export const removeSupportMeasureAttachment = async (write: MeasureWrite, measureId: string, attachmentId: string): Promise<SupportErrandVersion> => {
  const { apiService, errandId, user } = write;
  await assertWritable(write);

  await apiService.delete<unknown>({ url: measuresPath(errandId, measureId, 'attachments', attachmentId), sentBy: user });
  return { errandVersion: await errandVersionNow(write) };
};
