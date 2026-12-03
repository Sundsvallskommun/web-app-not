import { AdUser, AdUsersApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** The handlers: everyone in the backend's admin group. `name` is their username. */
export const getAdmins = (): Promise<AdUser[]> =>
  apiService.get<AdUsersApiResponse>('users/admins').then((res) => res.data.data);
