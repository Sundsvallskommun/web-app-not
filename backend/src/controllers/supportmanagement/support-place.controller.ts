import { Body, Controller, Param, Put, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { SupportPlacesInput } from '@/dtos/supportmanagement/support-place.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { EnrichedSupportErrandApiResponse } from '@/responses/supportmanagement/enriched-support-errand.response';
import ApiService from '@/services/api.service';
import { getEnrichedErrand } from '@/services/supportmanagement/enriched-errand.service';
import { savePlaces } from '@/services/supportmanagement/support-place.service';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

/** The errand's places are read with the errand (`places`); they are written here. */
@Controller('/supportmanagement/errands/:errandId/places')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportPlaceController {
  private readonly apiService = new ApiService();

  @Put('/')
  @OpenAPI({
    summary: "Replace the errand's places; its other parameters are left as they are. Returns the errand as saved, enriched like GET",
    description:
      'If-Match must carry the version of the errand the change is based on, as a quoted number ("3"). ' +
      'An errand changed since then answers 412; read it again and redo the change.',
  })
  @ResponseSchema(EnrichedSupportErrandApiResponse)
  async replace(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) { places }: SupportPlacesInput,
  ): Promise<EnrichedSupportErrandApiResponse> {
    assertUuid(errandId, 'errandId');
    // Read raw: @HeaderParam would JSON-parse the value and turn "3" into 3.
    const etag = assertIfMatch(req.get('if-match'));

    await savePlaces(this.apiService, errandId, places, etag, req.user);
    // As after an errand update: the client needs the version the write left.
    return { data: await getEnrichedErrand(this.apiService, errandId, req.user), message: 'success' };
  }
}
