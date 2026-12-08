import { Body, Controller, OnUndefined, Param, Post, Req, UploadedFiles, UseBefore } from 'routing-controllers';
import { OpenAPI } from 'routing-controllers-openapi';

import { SupportEmailInput, SupportSmsInput, SupportWebMessageInput } from '@/dtos/supportmanagement/support-message.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import ApiService from '@/services/api.service';
import { sendSupportEmail, sendSupportSms, sendSupportWebMessage } from '@/services/supportmanagement/support-message.service';
import { assertUuid } from '@/utils/assert-uuid';
import { messageUploadOptions } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const WHO_MAY_SEND =
  "Only on an open errand, and only by the errand's handler; anyone may write on an unassigned errand. " +
  'Anyone else gets 403, and a draft errand 409. The message is saved on the errand.';

@Controller('/supportmanagement/errands/:errandId/messages')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportMessageController {
  private readonly apiService = new ApiService();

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
  @OpenAPI({ summary: 'Send a web message to the e-service the errand came from', description: WHO_MAY_SEND })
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
