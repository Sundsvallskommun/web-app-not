import { ErrandRelation, ErrandRelationListApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** The errand's relations in both directions, those it made and those made to it. */
export const getErrandRelations = (errandId: string): Promise<ErrandRelation[]> =>
  apiService
    .get<ErrandRelationListApiResponse>(`supportmanagement/errands/${encodeURIComponent(errandId)}/relations`)
    .then((res) => res.data.data);
