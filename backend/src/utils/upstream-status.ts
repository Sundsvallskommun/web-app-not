import { HttpError } from 'routing-controllers';

/**
 * Whether an upstream call failed with one of these statuses, as passed on by ApiService. Checks HttpError, not
 * HttpException: HttpError's constructor resets the prototype, so `instanceof HttpException` is always false.
 */
export const isUpstreamStatus = (error: unknown, ...statuses: number[]): boolean => error instanceof HttpError && statuses.includes(error.httpCode);
