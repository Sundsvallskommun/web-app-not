import { MUNICIPALITY_ID } from '@config';

import { getApiBase } from '@/config/api-config';

export const employeePath = (...subPaths: string[]): string => [getApiBase('employee'), MUNICIPALITY_ID, ...subPaths].join('/');
