import { isUUID } from 'class-validator';

import { HttpException } from '@/exceptions/HttpException';

/** Rejects a path id that cannot be one before it reaches an upstream url. */
export const assertUuid = (value: string, name: string): void => {
  if (!isUUID(value)) {
    throw new HttpException(400, `${name} must be a UUID`);
  }
};
