import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const activeDirectoryPath = (...subPaths: string[]): string => [getApiBase('activedirectory'), MUNICIPALITY_ID, ...subPaths].join('/');
