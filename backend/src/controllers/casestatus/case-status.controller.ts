import { Controller, Get, QueryParams, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { CaseStatusSearchQuery } from '@/dtos/casestatus/case-status-search.query';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { CaseStatusListApiResponse } from '@/responses/casestatus/case-status.response';
import ApiService from '@/services/api.service';
import { searchLinkableErrands } from '@/services/casestatus/case-status.service';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/casestatus/errands')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class CaseStatusController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({
    summary: 'Find errands in any system to link with, by errand number or property designation',
    description: "Only errands in NOT's namespace and the namespaces and systems NOT shows; the latest submitted first.",
  })
  @ResponseSchema(CaseStatusListApiResponse)
  async search(@Req() req: RequestWithUser, @QueryParams(STRICT_VALIDATION) { query }: CaseStatusSearchQuery): Promise<CaseStatusListApiResponse> {
    return { data: await searchLinkableErrands(this.apiService, query, req.user), message: 'success' };
  }
}
