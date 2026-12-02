import { HttpException } from '@/exceptions/HttpException';

/** A strong ETag of an errand version, e.g. `"3"` - the only form SupportManagement accepts in If-Match. */
const ERRAND_VERSION_ETAG = /^"\d+"$/;

/**
 * Requires the `If-Match` header of a write and returns it as SupportManagement wants it.
 * Without it the write would silently overwrite changes made since the client read the errand,
 * so a missing header is refused (428) rather than let through.
 */
export const assertIfMatch = (ifMatch: string | undefined): string => {
  if (!ifMatch) {
    throw new HttpException(428, 'If-Match is required: send the version of the errand you read, e.g. "3"');
  }
  if (!ERRAND_VERSION_ETAG.test(ifMatch)) {
    throw new HttpException(400, 'If-Match must be the errand version as a quoted number, e.g. "3"');
  }
  return ifMatch;
};
