import { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

import { RequestWithUser } from '@/interfaces/auth.interface';
import { logger } from '@/utils/logger';

/**
 * Person lookups per handler and minute: well above what anyone does by hand, but it stops a script
 * from walking through the population register. Counted in memory per process, so with several
 * instances the limit applies per instance and a restart resets it.
 */
export const PERSON_LOOKUPS_PER_MINUTE = 30;

const usernameOf = (req: Request): string | undefined => (req as Partial<RequestWithUser>).user?.username;

export const personLookupLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: PERSON_LOOKUPS_PER_MINUTE,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req: Request) => usernameOf(req) ?? ipKeyGenerator(req.ip ?? ''),
  handler: (req: Request, res: Response) => {
    logger.warn(`AUDIT person lookup rate limited: user=${usernameOf(req) ?? 'unknown'}`);
    res.status(429).send({ message: 'Too many person lookups' });
  },
});
