import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const estateInfoPath = (...subPaths: string[]): string => [getApiBase('estateinfo'), MUNICIPALITY_ID, ...subPaths].join('/');

/** How many properties a search returns at most. */
export const MAX_PROPERTY_HITS = 10;
