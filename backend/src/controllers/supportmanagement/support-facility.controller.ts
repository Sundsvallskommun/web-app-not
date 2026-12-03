import { Body, Controller, Get, Param, Put, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { SupportFacilitiesInput } from '@/dtos/supportmanagement/support-facility.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportFacilitiesApiResponse } from '@/responses/supportmanagement/support-facility.response';
import ApiService from '@/services/api.service';
import { getFacilities, saveFacilities } from '@/services/supportmanagement/support-facility.service';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/supportmanagement/errands/:errandId/facilities')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportFacilityController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "The errand's facilities (properties)" })
  @ResponseSchema(SupportFacilitiesApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportFacilitiesApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await getFacilities(this.apiService, errandId, req.user), message: 'success' };
  }

  // TODO: this PATCHes .../parameters, which bumps the errand version. Require If-Match (assertIfMatch)
  // and return the new errand version, as PATCH /supportmanagement/errands/:errandId does.
  @Put('/')
  @OpenAPI({ summary: "Replace the errand's facilities; its other parameters are left as they are" })
  @ResponseSchema(SupportFacilitiesApiResponse)
  async replace(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) { facilities }: SupportFacilitiesInput,
  ): Promise<SupportFacilitiesApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await saveFacilities(this.apiService, errandId, facilities, req.user), message: 'success' };
  }
}
