import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const citizenPath = (...subPaths: string[]): string => [getApiBase('citizen'), MUNICIPALITY_ID, ...subPaths].join('/');
