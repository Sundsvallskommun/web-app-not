import { Body, Controller, Get, HttpCode, Param, Post, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { OrganizationNumberDto } from '@/dtos/legalentity/organization-number.dto';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  LegalEntityEngagementsApiResponse,
  LegalEntityPersonEngagementsApiResponse,
  LegalEntityProfileApiResponse,
} from '@/responses/legalentity/legal-entity.response';
import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getPersonNumber } from '@/services/citizen/citizen.service';
import {
  getLegalEntity,
  getOrganizationEngagements,
  getPartyIdByOrganizationNumber,
  getPersonEngagements,
} from '@/services/legalentity/legal-entity.service';
import { toLegalEntityPersonEngagement, toLegalEntityProfile } from '@/services/legalentity/legal-entity-mappers';
import { assertUuid } from '@/utils/assert-uuid';
import { isPersonNumber } from '@/utils/person-number';
import { STRICT_VALIDATION } from '@/utils/strict-validation';
import { isUpstreamStatus } from '@/utils/upstream-status';

@Controller('/legalentity')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class LegalEntityController {
  private readonly apiService = new ApiService();

  @Post('/search')
  @HttpCode(200)
  @OpenAPI({ summary: "Look up a company by organization number; a sole trader's may be written with its century" })
  @ResponseSchema(LegalEntityProfileApiResponse)
  async search(
    @Req() req: RequestWithUser,
    @Body(STRICT_VALIDATION) { organizationNumber }: OrganizationNumberDto,
  ): Promise<LegalEntityProfileApiResponse> {
    const audit = isPersonNumber(organizationNumber) ? auditPersonLookup : () => undefined;

    const partyId = await getPartyIdByOrganizationNumber(this.apiService, organizationNumber, req.user).catch((error: unknown) => {
      audit(req.user, 'failed');
      throw error;
    });
    if (!partyId) {
      audit(req.user, 'not found');
      throw new HttpException(404, 'Organization not found');
    }

    const legalEntity = await getLegalEntity(this.apiService, partyId, req.user).catch((error: unknown) => {
      audit(req.user, 'failed', partyId);
      throw error;
    });
    audit(req.user, 'found', partyId);
    return { data: toLegalEntityProfile(partyId, legalEntity), message: 'success' };
  }

  @Get('/person/:partyId/engagements')
  @OpenAPI({ summary: 'The companies the person with this party id is engaged in' })
  @ResponseSchema(LegalEntityPersonEngagementsApiResponse)
  async personEngagements(@Req() req: RequestWithUser, @Param('partyId') partyId: string): Promise<LegalEntityPersonEngagementsApiResponse> {
    assertUuid(partyId, 'partyId');

    // The personal number is resolved here and never leaves the BFF. A party id Citizen does not know, such as a
    // company's, has no engagements as a person.
    const personNumber = await getPersonNumber(this.apiService, partyId, req.user).catch((error: unknown) => {
      if (isUpstreamStatus(error, 400, 404)) {
        return undefined;
      }
      throw error;
    });
    if (!personNumber) {
      return { data: [], message: 'success' };
    }

    const engagements = await getPersonEngagements(this.apiService, personNumber, req.user);
    return { data: engagements.map(toLegalEntityPersonEngagement), message: 'success' };
  }

  @Get('/:partyId')
  @OpenAPI({ summary: 'The company with this party id' })
  @ResponseSchema(LegalEntityProfileApiResponse)
  async profile(@Req() req: RequestWithUser, @Param('partyId') partyId: string): Promise<LegalEntityProfileApiResponse> {
    assertUuid(partyId, 'partyId');

    const legalEntity = await getLegalEntity(this.apiService, partyId, req.user);
    return { data: toLegalEntityProfile(partyId, legalEntity), message: 'success' };
  }

  @Get('/:partyId/engagements')
  @OpenAPI({ summary: 'The people engaged in the company with this party id' })
  @ResponseSchema(LegalEntityEngagementsApiResponse)
  async engagements(@Req() req: RequestWithUser, @Param('partyId') partyId: string): Promise<LegalEntityEngagementsApiResponse> {
    assertUuid(partyId, 'partyId');

    return { data: await getOrganizationEngagements(this.apiService, partyId, req.user), message: 'success' };
  }
}
