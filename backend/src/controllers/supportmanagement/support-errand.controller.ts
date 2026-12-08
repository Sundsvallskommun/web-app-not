import { Body, Controller, Get, HttpCode, Param, Patch, Post, QueryParams, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { supportErrandsPath } from '@/config/supportmanagement';
import { CountResponse, PageErrand } from '@/data-contracts/supportmanagement/data-contracts';
import { ErrandFilterQuery } from '@/dtos/supportmanagement/errand-filter.query';
import { ErrandListQuery } from '@/dtos/supportmanagement/errand-list.query';
import { NewSupportErrandDto } from '@/dtos/supportmanagement/new-support-errand.dto';
import { UpdateSupportErrandDto } from '@/dtos/supportmanagement/update-support-errand.dto';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { EnrichedSupportErrandApiResponse } from '@/responses/supportmanagement/enriched-support-errand.response';
import { SupportErrand, SupportErrandApiResponse } from '@/responses/supportmanagement/support-errand.response';
import { SupportErrandCountApiResponse } from '@/responses/supportmanagement/support-errand-count.response';
import { SupportErrandPageApiResponse } from '@/responses/supportmanagement/support-errand-page.response';
import ApiService from '@/services/api.service';
import { buildErrandFilter } from '@/services/supportmanagement/errand-filter.service';
import { assertErrandUpdateAllowed, needsErrandForRules } from '@/services/supportmanagement/errand-update-rules';
import { createSupportErrand } from '@/services/supportmanagement/new-errand.service';
import { withOrganizationNumberParameters } from '@/services/supportmanagement/organization-number-parameters';
import { withStakeholderNumbers } from '@/services/supportmanagement/stakeholder-numbers';
import { withSavedFacilityParameters } from '@/services/supportmanagement/support-facility.service';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

/** E.g. NOT-26115412. */
const ERRAND_NUMBER = /^[A-Z]+-\d+$/;

const DEFAULT_PAGE_SIZE = 10;

/** Ends with the id, so errands with equal values keep their order and none is repeated or skipped between pages. */
const stableSort = (sort?: string): string[] | undefined =>
  sort === undefined ? undefined : [sort, `id,${sort.endsWith(',desc') ? 'desc' : 'asc'}`];

@Controller('/supportmanagement/errands')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportErrandController {
  private apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: 'Search errands, a page at a time' })
  @ResponseSchema(SupportErrandPageApiResponse)
  async getErrands(
    @Req() req: RequestWithUser,
    @QueryParams(STRICT_VALIDATION) { page, size, sort, ...filter }: ErrandListQuery,
  ): Promise<SupportErrandPageApiResponse> {
    const params = { filter: buildErrandFilter(filter), page: page ?? 0, size: size ?? DEFAULT_PAGE_SIZE, sort: stableSort(sort) };
    // Spring reads repeated `sort` params; axios would otherwise send `sort[]`.
    const res = await this.apiService.get<PageErrand>({ url: supportErrandsPath(), params, paramsSerializer: { indexes: null }, sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Get('/count')
  @OpenAPI({ summary: 'Count the errands matching the filters' })
  @ResponseSchema(SupportErrandCountApiResponse)
  async countErrands(@Req() req: RequestWithUser, @QueryParams(STRICT_VALIDATION) filter: ErrandFilterQuery): Promise<SupportErrandCountApiResponse> {
    const params = { filter: buildErrandFilter(filter) };
    const res = await this.apiService.get<CountResponse>({ url: supportErrandsPath('count'), params, sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Get('/errandnumber/:errandNumber')
  @OpenAPI({ summary: 'Return an errand by its errand number, e.g. NOT-26115412' })
  @ResponseSchema(EnrichedSupportErrandApiResponse)
  async getErrandByNumber(@Req() req: RequestWithUser, @Param('errandNumber') errandNumber: string): Promise<EnrichedSupportErrandApiResponse> {
    if (!ERRAND_NUMBER.test(errandNumber)) {
      throw new HttpException(400, 'errandNumber must look like ABC-123');
    }
    const params = { filter: `errandNumber:'${errandNumber}'`, size: 1 };
    const res = await this.apiService.get<PageErrand>({ url: supportErrandsPath(), params, sentBy: req.user });
    const errand = res.data.content?.[0];
    if (!errand) {
      throw new HttpException(404, 'Not found');
    }
    return { data: await withStakeholderNumbers(this.apiService, errand, req.user), message: 'success' };
  }

  @Get('/:errandId')
  @OpenAPI({ summary: 'Return an errand by id' })
  @ResponseSchema(EnrichedSupportErrandApiResponse)
  async getErrand(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<EnrichedSupportErrandApiResponse> {
    assertUuid(errandId, 'errandId');
    const res = await this.apiService.get<SupportErrand>({ url: supportErrandsPath(errandId), sentBy: req.user });
    return { data: await withStakeholderNumbers(this.apiService, res.data, req.user), message: 'success' };
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({ summary: 'Create an errand with defaults, assigned to the current user, optionally with labels, stakeholders and JSON parameters' })
  @ResponseSchema(SupportErrandApiResponse, { statusCode: 201 })
  async createErrand(
    @Req() req: RequestWithUser,
    @Body({ required: false, ...STRICT_VALIDATION }) prefill: NewSupportErrandDto,
  ): Promise<SupportErrandApiResponse> {
    const errand = await createSupportErrand(this.apiService, prefill, req.user);
    return { data: errand, message: 'success' };
  }

  @Patch('/:errandId')
  @OpenAPI({
    summary: 'Update an errand; send only the fields that change. Returns the errand as saved, enriched like GET',
    description:
      'If-Match must carry the version of the errand the change is based on, as a quoted number ("3"). ' +
      'An errand changed since then answers 412; read it again and redo the change. ' +
      "Only the errand's handler may change its priority or status, except when taking a new errand or reopening a closed one; " +
      'anyone else gets 403.',
  })
  @ResponseSchema(EnrichedSupportErrandApiResponse)
  async updateErrand(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) changes: UpdateSupportErrandDto,
  ): Promise<EnrichedSupportErrandApiResponse> {
    assertUuid(errandId, 'errandId');
    // Read raw: @HeaderParam would JSON-parse the value and turn "3" into 3.
    const etag = assertIfMatch(req.get('if-match'));
    if (needsErrandForRules(changes)) {
      const current = await this.apiService.get<SupportErrand>({ url: supportErrandsPath(errandId), sentBy: req.user });
      assertErrandUpdateAllowed({ errand: current.data, changes, user: req.user });
    }
    if (changes.parameters) {
      changes.parameters = await withSavedFacilityParameters(this.apiService, errandId, changes.parameters, req.user);
    }
    if (changes.stakeholders) {
      changes.stakeholders = await withOrganizationNumberParameters(this.apiService, changes.stakeholders, req.user);
    }
    await this.apiService.patch<SupportErrand>({
      url: supportErrandsPath(errandId),
      data: changes,
      headers: { 'If-Match': etag },
      sentBy: req.user,
    });
    // SupportManagement answers a PATCH with the version from before it, so the errand is read
    // again: a client that kept the PATCH answer would have its next change refused as stale.
    const saved = await this.apiService.get<SupportErrand>({ url: supportErrandsPath(errandId), sentBy: req.user });
    return { data: await withStakeholderNumbers(this.apiService, saved.data, req.user), message: 'success' };
  }
}
