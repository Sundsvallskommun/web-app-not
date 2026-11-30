import { User } from '@/interfaces/users.interface';
import { logger } from '@/utils/logger';

type LookupOutcome = 'found' | 'not found' | 'failed';

/** Records who looked up whom - by party id, never by personal number - and with what outcome. */
export const auditPersonLookup = (user: User, outcome: LookupOutcome, partyId?: string): void => {
  const fields = [`user=${user.username}`, `outcome=${outcome}`, ...(partyId ? [`partyId=${partyId}`] : [])];
  logger.info(`AUDIT person lookup: ${fields.join(' ')}`);
};
