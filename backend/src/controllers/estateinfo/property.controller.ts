import { Controller, Get, QueryParams, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { estateInfoPath, MAX_PROPERTY_HITS } from '@/config/estate-info';
import { EstateAddressResponse, EstateDesignationResponse } from '@/data-contracts/estateinfo/data-contracts';
import { PropertySearchQuery } from '@/dtos/estateinfo/property-search.query';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { PropertyHit, PropertyHitsApiResponse } from '@/responses/estateinfo/property.response';
import ApiService from '@/services/api.service';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const toPropertyHit = ({ designation, address, districtname }: EstateDesignationResponse | EstateAddressResponse): PropertyHit => ({
  designation,
  address,
  districtname,
});

/** Properties, looked up in estate-info. */
@Controller('/properties')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class PropertyController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: 'Search properties by designation or by address; give exactly one of them' })
  @ResponseSchema(PropertyHitsApiResponse)
  async search(
    @Req() req: RequestWithUser,
    @QueryParams(STRICT_VALIDATION) { designation, address }: PropertySearchQuery,
  ): Promise<PropertyHitsApiResponse> {
    if ((designation === undefined) === (address === undefined)) {
      throw new HttpException(400, 'Give either designation or address');
    }

    const res =
      designation === undefined
        ? await this.apiService.get<EstateAddressResponse[]>({
            url: estateInfoPath('estate-by-address'),
            params: { address, maxHits: MAX_PROPERTY_HITS },
            sentBy: req.user,
          })
        : await this.apiService.get<EstateDesignationResponse[]>({
            url: estateInfoPath('estate-by-designation'),
            params: { designation, maxHits: MAX_PROPERTY_HITS },
            sentBy: req.user,
          });
    return { data: res.data.map(toPropertyHit), message: 'success' };
  }
}
