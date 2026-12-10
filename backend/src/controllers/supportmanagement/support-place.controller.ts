import { Body, Controller, Get, Param, Put, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { SupportPlacesInput } from '@/dtos/supportmanagement/support-place.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportPlacesApiResponse } from '@/responses/supportmanagement/support-place.response';
import ApiService from '@/services/api.service';
import { getPlaces, savePlaces } from '@/services/supportmanagement/support-place.service';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/supportmanagement/errands/:errandId/places')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportPlaceController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "The errand's places" })
  @ResponseSchema(SupportPlacesApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportPlacesApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await getPlaces(this.apiService, errandId, req.user), message: 'success' };
  }

  // TODO: this PATCHes .../parameters, which bumps the errand version. Require If-Match (assertIfMatch)
  // and return the new errand version, as PATCH /supportmanagement/errands/:errandId does.
  @Put('/')
  @OpenAPI({ summary: "Replace the errand's places; its other parameters are left as they are" })
  @ResponseSchema(SupportPlacesApiResponse)
  async replace(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) { places }: SupportPlacesInput,
  ): Promise<SupportPlacesApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await savePlaces(this.apiService, errandId, places, req.user), message: 'success' };
  }
}
