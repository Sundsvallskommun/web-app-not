import { ADMIN_GROUP, DOMAIN } from '@config';
import { Controller, Get, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { activeDirectoryPath } from '@/config/active-directory';
import { OUChildren } from '@/data-contracts/activedirectory/data-contracts';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { AdUser, AdUsersApiResponse } from '@/responses/activedirectory/ad-user.response';
import ApiService from '@/services/api.service';

/** The admin group changes rarely, so its members are fetched at most once an hour for all users. */
const ADMINS_CACHE_TTL_MS = 60 * 60 * 1000;

let cachedAdmins: AdUser[] | undefined;
let cachedAt = 0;

@Controller('/users')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class ActiveDirectoryController {
  private readonly apiService = new ApiService();

  @Get('/admins')
  @OpenAPI({ summary: 'Return all users in the configured admin group' })
  @ResponseSchema(AdUsersApiResponse)
  async usersInAdminGroup(@Req() req: RequestWithUser): Promise<AdUsersApiResponse> {
    const now = Date.now();
    if (!cachedAdmins || now - cachedAt >= ADMINS_CACHE_TTL_MS) {
      const res = await this.apiService.get<OUChildren[]>({ url: activeDirectoryPath('groupmembers', DOMAIN, ADMIN_GROUP), sentBy: req.user });
      cachedAdmins = res.data.map(({ displayName, name, guid }) => ({ displayName, name, guid }));
      cachedAt = now;
    }

    return { data: cachedAdmins, message: 'success' };
  }
}
