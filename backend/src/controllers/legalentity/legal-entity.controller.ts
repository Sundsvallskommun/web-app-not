import { isUUID } from 'class-validator';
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
import { getPersonNumber } from '@/services/citizen/citizen.service';
import { getLegalEntity, getOrganizationEngagements, getPersonEngagements } from '@/services/legalentity/legal-entity.service';
import { toLegalEntityPersonEngagement, toLegalEntityProfile } from '@/services/legalentity/legal-entity-mappers';
import { getPartyIdByOrganizationNumber } from '@/services/party/party.service';
import { STRICT_VALIDATION } from '@/utils/strict-validation';
import { isUpstreamStatus } from '@/utils/upstream-status';

const assertPartyId = (partyId: string): void => {
  if (!isUUID(partyId)) {
    throw new HttpException(400, 'partyId must be a UUID');
  }
};

@Controller('/legalentity')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class LegalEntityController {
  private readonly apiService = new ApiService();

  @Post('/search')
  @HttpCode(200)
  @OpenAPI({ summary: 'Look up a company by organization number' })
  @ResponseSchema(LegalEntityProfileApiResponse)
  async search(
    @Req() req: RequestWithUser,
    @Body(STRICT_VALIDATION) { organizationNumber }: OrganizationNumberDto,
  ): Promise<LegalEntityProfileApiResponse> {
    const partyId = await getPartyIdByOrganizationNumber(this.apiService, organizationNumber, req.user);
    if (!partyId) {
      throw new HttpException(404, 'Organization not found');
    }

    const legalEntity = await getLegalEntity(this.apiService, partyId, req.user);
    return { data: toLegalEntityProfile(partyId, legalEntity), message: 'success' };
  }

  @Get('/person/:partyId/engagements')
  @OpenAPI({ summary: 'The companies the person with this party id is engaged in' })
  @ResponseSchema(LegalEntityPersonEngagementsApiResponse)
  async personEngagements(@Req() req: RequestWithUser, @Param('partyId') partyId: string): Promise<LegalEntityPersonEngagementsApiResponse> {
    assertPartyId(partyId);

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
    assertPartyId(partyId);

    const legalEntity = await getLegalEntity(this.apiService, partyId, req.user);
    return { data: toLegalEntityProfile(partyId, legalEntity), message: 'success' };
  }

  @Get('/:partyId/engagements')
  @OpenAPI({ summary: 'The people engaged in the company with this party id' })
  @ResponseSchema(LegalEntityEngagementsApiResponse)
  async engagements(@Req() req: RequestWithUser, @Param('partyId') partyId: string): Promise<LegalEntityEngagementsApiResponse> {
    assertPartyId(partyId);

    return { data: await getOrganizationEngagements(this.apiService, partyId, req.user), message: 'success' };
  }
}
