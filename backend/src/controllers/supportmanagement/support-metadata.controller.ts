import { Controller, Get, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { CATEGORIZATION_ROOT, supportMetadataPath } from '@/config/supportmanagement';
import { MetadataResponse } from '@/data-contracts/supportmanagement/data-contracts';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportMetadataApiResponse } from '@/responses/supportmanagement/metadata/support-metadata.response';
import ApiService from '@/services/api.service';
import { withCategorizationLabels } from '@/utils/categorization-labels';

@Controller('/supportmanagement/metadata')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportMetadataController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({
    summary: "Return the namespace's metadata: categories, labels (the levels below the categorization root), statuses, roles, phases and more",
  })
  @ResponseSchema(SupportMetadataApiResponse)
  async getMetadata(@Req() req: RequestWithUser): Promise<SupportMetadataApiResponse> {
    const res = await this.apiService.get<MetadataResponse>({ url: supportMetadataPath(), sentBy: req.user });
    return { data: withCategorizationLabels(res.data, CATEGORIZATION_ROOT), message: 'success' };
  }
}
