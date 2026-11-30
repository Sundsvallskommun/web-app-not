import { User } from '@data-contracts/backend/data-contracts';
import { ServiceResponse } from '@interfaces/services';

import { ApiResponse, apiService } from '../api-service';

const handleSetUserResponse: (res: ApiResponse<User>) => User = (res) => ({
  name: res.data.name,
  firstName: res.data.firstName,
  lastName: res.data.lastName,
  username: res.data.username,
  email: res.data.email,
  permissions: res.data.permissions,
});

export const getMe: () => Promise<ServiceResponse<User>> = () => {
  return apiService
    .get<ApiResponse<User>>('me')
    .then((res) => ({ data: handleSetUserResponse(res.data) }))
    .catch((e: unknown) => {
      const err = e as { response?: { status?: number; data?: { message?: string } } };
      return {
        message: err.response?.data?.message,
        error: err.response?.status ?? 'UNKNOWN ERROR',
      };
    });
};
