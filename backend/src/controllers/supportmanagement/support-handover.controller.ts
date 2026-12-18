import { isUUID } from 'class-validator';
import { Body, Controller, Get, HttpCode, Param, Post, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { SupportHandoverInput, SupportHandoverPreviewInput } from '@/dtos/supportmanagement/support-handover.input';
import { HttpException } from '@/exceptions/HttpException';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  SupportHandoverPreviewApiResponse,
  SupportHandoverResultApiResponse,
  SupportHandoverTargetListApiResponse,
} from '@/responses/supportmanagement/support-handover.response';
import ApiService from '@/services/api.service';
import { handOverErrand, listHandoverTargets, previewHandover } from '@/services/supportmanagement/support-handover.service';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

/** The client makes the key once per handover it means to make, and sends it again on every retry of it. */
const assertIdempotencyKey = (key: string | undefined): string => {
  if (!key || !isUUID(key)) {
    throw new HttpException(400, 'Idempotency-Key must be a UUID');
  }
  return key;
};

@Controller('/supportmanagement')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportHandoverController {
  private readonly apiService = new ApiService();

  @Get('/handover/targets')
  @OpenAPI({ summary: 'The namespaces an errand can be handed over to, in the order they are offered' })
  @ResponseSchema(SupportHandoverTargetListApiResponse)
  async targets(@Req() req: RequestWithUser): Promise<SupportHandoverTargetListApiResponse> {
    return { data: await listHandoverTargets(this.apiService, req.user), message: 'success' };
  }

  @Post('/errands/:errandId/handover/preview')
  @HttpCode(200)
  @OpenAPI({
    summary: 'How the errand would be handed over to the namespace, and what can be chosen for the new errand; changes nothing',
  })
  @ResponseSchema(SupportHandoverPreviewApiResponse)
  async preview(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: SupportHandoverPreviewInput,
  ): Promise<SupportHandoverPreviewApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await previewHandover(this.apiService, errandId, input, req.user), message: 'success' };
  }

  @Post('/errands/:errandId/handover')
  @HttpCode(201)
  @OpenAPI({
    summary: 'Hand the errand over to another namespace, which creates an errand of its own; this one is closed or stays open',
    description:
      'Takes an Idempotency-Key header (a UUID): a retry with the same key returns the errand already created. Handing over ' +
      'to a namespace the errand was handed over to before returns that errand. A closed errand answers 403. With ' +
      'closeErrand, the errand is closed even then; it takes If-Match (428 without, 412 when the errand has changed) and ' +
      'answers with the closed errand.',
  })
  @ResponseSchema(SupportHandoverResultApiResponse, { statusCode: 201 })
  async handOver(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: SupportHandoverInput,
  ): Promise<SupportHandoverResultApiResponse> {
    assertUuid(errandId, 'errandId');
    const idempotencyKey = assertIdempotencyKey(req.get('idempotency-key'));
    const ifMatch = input.closeErrand ? assertIfMatch(req.get('if-match')) : undefined;

    return {
      data: await handOverErrand(this.apiService, errandId, input, { idempotencyKey, ...(ifMatch && { ifMatch }) }, req.user),
      message: 'success',
    };
  }
}
