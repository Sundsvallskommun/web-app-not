import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const legalEntityPath = (...subPaths: string[]): string => [getApiBase('legalentity'), MUNICIPALITY_ID, ...subPaths].join('/');
