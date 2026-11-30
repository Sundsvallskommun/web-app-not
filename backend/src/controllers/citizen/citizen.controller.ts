import { Body, Controller, HttpCode, Post, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { PersonNumberDto } from '@/dtos/citizen/person-number.dto';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { personLookupLimiter } from '@/middlewares/person-lookup-limiter.middleware';
import { PersonSearchApiResponse } from '@/responses/citizen/person-search-result.response';
import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getCitizen, getPartyIdByPersonNumber } from '@/services/citizen/citizen.service';
import { toPersonSearchResult } from '@/services/citizen/person-search-result';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/citizen')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class CitizenController {
  private readonly apiService = new ApiService();

  @Post('/search')
  @HttpCode(200)
  @UseBefore(personLookupLimiter)
  @OpenAPI({ summary: 'Look up a person by personal number, sent in the body to keep it out of URLs' })
  @ResponseSchema(PersonSearchApiResponse)
  async search(@Req() req: RequestWithUser, @Body(STRICT_VALIDATION) { personNumber }: PersonNumberDto): Promise<PersonSearchApiResponse> {
    const partyId = await getPartyIdByPersonNumber(this.apiService, personNumber, req.user).catch((error: unknown) => {
      auditPersonLookup(req.user, 'failed');
      throw error;
    });
    if (!partyId) {
      auditPersonLookup(req.user, 'not found');
      throw new HttpException(404, 'Person not found');
    }

    const citizen = await getCitizen(this.apiService, partyId, req.user).catch((error: unknown) => {
      auditPersonLookup(req.user, 'failed', partyId);
      throw error;
    });
    auditPersonLookup(req.user, 'found', partyId);

    return { data: toPersonSearchResult(partyId, citizen), message: 'success' };
  }
}
