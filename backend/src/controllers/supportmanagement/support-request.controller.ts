import { Body, Controller, Get, HttpCode, Param, Post, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { SupportRequestInput } from '@/dtos/supportmanagement/support-request.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportRequestResultApiResponse, SupportRequestTargetListApiResponse } from '@/responses/supportmanagement/support-request.response';
import ApiService from '@/services/api.service';
import { sendSupportRequest } from '@/services/supportmanagement/support-request.service';
import { listSupportRequestTargets } from '@/services/supportmanagement/support-request-targets';
import { assertIdempotencyKey } from '@/utils/assert-idempotency-key';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/supportmanagement')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportRequestController {
  private readonly apiService = new ApiService();

  @Get('/support-requests/targets')
  @OpenAPI({
    summary: 'The namespaces an uppdrag can go to, in the order they are offered',
    description: 'The handover targets with exactly one label with resource name REQUEST_FROM_NOT, which every uppdrag there is categorized with.',
  })
  @ResponseSchema(SupportRequestTargetListApiResponse)
  async targets(@Req() req: RequestWithUser): Promise<SupportRequestTargetListApiResponse> {
    return { data: await listSupportRequestTargets(this.apiService, req.user), message: 'success' };
  }

  @Post('/errands/:errandId/support-requests')
  @HttpCode(201)
  @OpenAPI({
    summary: 'Send an uppdrag: create an errand in another namespace with the chosen stakeholders and attachments; this one stays open',
    description:
      "The new errand is categorized with the target's REQUEST_FROM_NOT label (400 for a namespace without one), is related to this one (SUPPORT_REQUEST) and gets the message in an internal conversation. Takes an " +
      'Idempotency-Key header (a UUID): a retry with the same key finishes and returns the errand already created. Takes ' +
      'If-Match (428 without, 412 when the errand has changed), so what is copied is what the handler saw; stakeholders are ' +
      'chosen by their stakeholderKey (400 for one the errand does not have). A ' +
      'closed errand answers 403. Attachments that could not be copied are listed in failedAttachmentIds.',
  })
  @ResponseSchema(SupportRequestResultApiResponse, { statusCode: 201 })
  async send(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: SupportRequestInput,
  ): Promise<SupportRequestResultApiResponse> {
    assertUuid(errandId, 'errandId');
    const idempotencyKey = assertIdempotencyKey(req.get('idempotency-key'));
    const ifMatch = assertIfMatch(req.get('if-match'));

    return { data: await sendSupportRequest(this.apiService, errandId, input, { idempotencyKey, ifMatch }, req.user), message: 'success' };
  }
}
