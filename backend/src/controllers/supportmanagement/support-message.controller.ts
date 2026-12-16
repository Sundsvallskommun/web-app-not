import { Response } from 'express';
import { Body, Controller, Get, OnUndefined, Param, Post, Put, Req, Res, UploadedFiles, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { ATTACHMENT_STALL_TIMEOUT_MS, supportErrandsPath } from '@/config/supportmanagement';
import {
  SupportEmailInput,
  SupportMessageViewedInput,
  SupportSmsInput,
  SupportWebMessageInput,
} from '@/dtos/supportmanagement/support-message.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportCommunicationListApiResponse } from '@/responses/supportmanagement/support-communication.response';
import ApiService from '@/services/api.service';
import { listSupportMessages, sendSupportEmail, sendSupportSms, sendSupportWebMessage } from '@/services/supportmanagement/support-message.service';
import { assertUuid } from '@/utils/assert-uuid';
import { attachmentContentDisposition, DOWNLOAD_SECURITY_HEADERS, messageUploadOptions, safeContentType } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';
import { isUpstreamStatus } from '@/utils/upstream-status';

const WHO_MAY_SEND =
  'Anyone may send on an open errand, whoever its handler is; a closed errand gives 403, and a draft errand 409. ' +
  'The message is saved on the errand.';

@Controller('/supportmanagement/errands/:errandId/messages')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportMessageController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "The errand's emails, SMS and web messages, sent and received" })
  @ResponseSchema(SupportCommunicationListApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportCommunicationListApiResponse> {
    assertUuid(errandId, 'errandId');
    return { data: await listSupportMessages(this.apiService, errandId, req.user), message: 'success' };
  }

  @Put('/:communicationId/viewed')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Mark a message as read or unread', description: 'Allowed on a closed errand too; it does not change the errand.' })
  async viewed(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('communicationId') communicationId: string,
    @Body(STRICT_VALIDATION) { viewed }: SupportMessageViewedInput,
  ): Promise<void> {
    assertUuid(errandId, 'errandId');
    assertUuid(communicationId, 'communicationId');
    await this.apiService.put<unknown>({
      url: supportErrandsPath(errandId, 'communication', communicationId, 'viewed', String(viewed)),
      sentBy: req.user,
    });
  }

  @Get('/:communicationId/attachments/:attachmentId')
  @OpenAPI({
    summary: "Download a message's attachment as a file",
    description: 'Also a file sent from the errand by attachmentIds, which SupportManagement lists on the message under its errand attachment id.',
    responses: { '200': { description: 'The file', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } } },
  })
  async download(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('communicationId') communicationId: string,
    @Param('attachmentId') attachmentId: string,
    @Res() response: Response,
  ): Promise<Response> {
    assertUuid(errandId, 'errandId');
    assertUuid(communicationId, 'communicationId');
    assertUuid(attachmentId, 'attachmentId');

    const fetchFile = (url: string) =>
      this.apiService.get<ArrayBuffer>({ url, responseType: 'arraybuffer', timeout: ATTACHMENT_STALL_TIMEOUT_MS, sentBy: req.user });
    // SupportManagement serves only a message's own files here; one sent by attachmentIds is an errand attachment.
    const res = await fetchFile(supportErrandsPath(errandId, 'communication', communicationId, 'attachments', attachmentId)).catch(
      (error: unknown) => {
        if (!isUpstreamStatus(error, 404)) throw error;
        return fetchFile(supportErrandsPath(errandId, 'attachments', attachmentId));
      },
    );

    return response
      .set({
        ...DOWNLOAD_SECURITY_HEADERS,
        'Content-Type': safeContentType(res.headers?.['content-type']),
        'Content-Disposition': attachmentContentDisposition(res.headers?.['content-disposition']),
      })
      .send(Buffer.from(res.data));
  }

  @Post('/email')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Send an email from the errand, with new files and attachments already on the errand', description: WHO_MAY_SEND })
  async email(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @UploadedFiles('files', { options: messageUploadOptions, required: false }) files: Express.Multer.File[] | undefined,
    @Body(STRICT_VALIDATION) input: SupportEmailInput,
  ): Promise<void> {
    assertUuid(errandId, 'errandId');
    await sendSupportEmail(this.apiService, errandId, input, files, req.user);
  }

  @Post('/sms')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Send an SMS from the errand', description: WHO_MAY_SEND })
  async sms(@Req() req: RequestWithUser, @Param('errandId') errandId: string, @Body(STRICT_VALIDATION) input: SupportSmsInput): Promise<void> {
    assertUuid(errandId, 'errandId');
    await sendSupportSms(this.apiService, errandId, input, req.user);
  }

  @Post('/webmessage')
  @OnUndefined(204)
  @OpenAPI({
    summary: 'Send a web message to the e-service the errand came from',
    description: `${WHO_MAY_SEND} 409 on an errand without an e-service channel (ESERVICE, ESERVICE_INTERNAL) and the e-service's case id (external tag caseId).`,
  })
  async webMessage(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @UploadedFiles('files', { options: messageUploadOptions, required: false }) files: Express.Multer.File[] | undefined,
    @Body(STRICT_VALIDATION) input: SupportWebMessageInput,
  ): Promise<void> {
    assertUuid(errandId, 'errandId');
    await sendSupportWebMessage(this.apiService, errandId, input, files, req.user);
  }
}
