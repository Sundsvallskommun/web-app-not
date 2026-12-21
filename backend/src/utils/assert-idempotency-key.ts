import { isUUID } from 'class-validator';

import { HttpException } from '@/exceptions/HttpException';

/** The client makes the key once per write it means to make, and sends it again on every retry of it. */
export const assertIdempotencyKey = (key: string | undefined): string => {
  if (!key || !isUUID(key)) {
    throw new HttpException(400, 'Idempotency-Key must be a UUID');
  }
  return key;
};
