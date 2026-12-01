import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const partyPath = (...subPaths: string[]): string => [getApiBase('party'), MUNICIPALITY_ID, ...subPaths].join('/');
