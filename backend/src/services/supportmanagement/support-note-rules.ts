import { CLOSED_ERRAND_STATUSES } from '@/config/supportmanagement';
import { Errand } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';

/** Refuses with 403 any write to the notes of a closed errand. Anyone may write on an open errand, whoever its handler is. */
export const assertNotesWritable = (errand: Pick<Errand, 'status'>): void => {
  if (errand.status && CLOSED_ERRAND_STATUSES.has(errand.status)) {
    throw new HttpException(403, 'Notes on a closed errand cannot be written, changed or removed');
  }
};
