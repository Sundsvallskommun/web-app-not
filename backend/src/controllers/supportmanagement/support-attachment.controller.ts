import { Response } from 'express';
import { Body, Controller, Delete, Get, HttpCode, OnUndefined, Param, Patch, Post, Req, Res, UploadedFile, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { ATTACHMENT_STALL_TIMEOUT_MS, supportErrandsPath } from '@/config/supportmanagement';
import { ErrandAttachment } from '@/data-contracts/supportmanagement/data-contracts';
import { NewSupportAttachmentInput, SupportAttachmentPurposeInput } from '@/dtos/supportmanagement/support-attachment.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  SupportAttachmentApiResponse,
  SupportAttachmentCreatedApiResponse,
  SupportAttachmentListApiResponse,
} from '@/responses/supportmanagement/support-attachment.response';
import ApiService from '@/services/api.service';
import { setAttachmentPurpose, uploadSupportAttachment } from '@/services/supportmanagement/support-attachment.service';
import { assertUuid } from '@/utils/assert-uuid';
import { attachmentContentDisposition, attachmentUploadOptions, safeContentType } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

/**
 * Served on every download, on top of safeContentType and Content-Disposition: should the browser render the file
 * anyway, it runs in an opaque origin with no scripts and nothing loaded.
 */
const DOWNLOAD_SECURITY_HEADERS = {
  'Content-Security-Policy': "sandbox; default-src 'none'",
  'Cache-Control': 'private, no-store',
};

const assertIds = (errandId: string, attachmentId?: string): void => {
  assertUuid(errandId, 'errandId');
  if (attachmentId !== undefined) {
    assertUuid(attachmentId, 'attachmentId');
  }
};

@Controller('/supportmanagement/errands/:errandId/attachments')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportAttachmentController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "List the errand's attachments" })
  @ResponseSchema(SupportAttachmentListApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportAttachmentListApiResponse> {
    assertIds(errandId);

    const res = await this.apiService.get<ErrandAttachment[]>({ url: supportErrandsPath(errandId, 'attachments'), sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Get('/:attachmentId')
  @OpenAPI({
    summary: 'Download an attachment as a file',
    responses: { '200': { description: 'The file', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } } },
  })
  async download(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('attachmentId') attachmentId: string,
    @Res() response: Response,
  ): Promise<Response> {
    assertIds(errandId, attachmentId);

    const res = await this.apiService.get<ArrayBuffer>({
      url: supportErrandsPath(errandId, 'attachments', attachmentId),
      responseType: 'arraybuffer',
      timeout: ATTACHMENT_STALL_TIMEOUT_MS,
      sentBy: req.user,
    });

    return response
      .set({
        ...DOWNLOAD_SECURITY_HEADERS,
        'Content-Type': safeContentType(res.headers?.['content-type']),
        'Content-Disposition': attachmentContentDisposition(res.headers?.['content-disposition']),
      })
      .send(Buffer.from(res.data));
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({ summary: 'Upload a file to the errand with the channel it came through, optionally with its purpose' })
  @ResponseSchema(SupportAttachmentCreatedApiResponse, { statusCode: 201 })
  async upload(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @UploadedFile('file', { options: attachmentUploadOptions, required: true }) file: Express.Multer.File,
    @Body(STRICT_VALIDATION) { channel, purposeId }: NewSupportAttachmentInput,
  ): Promise<SupportAttachmentCreatedApiResponse> {
    assertIds(errandId);

    const id = await uploadSupportAttachment(this.apiService, errandId, file, channel, purposeId, req.user);
    return { data: { id }, message: 'success' };
  }

  @Patch('/:attachmentId')
  @OpenAPI({ summary: 'Change the purpose of an attachment' })
  @ResponseSchema(SupportAttachmentApiResponse)
  async updatePurpose(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('attachmentId') attachmentId: string,
    @Body(STRICT_VALIDATION) { purposeId }: SupportAttachmentPurposeInput,
  ): Promise<SupportAttachmentApiResponse> {
    assertIds(errandId, attachmentId);

    const data = await setAttachmentPurpose(this.apiService, errandId, attachmentId, purposeId, req.user);
    return { data, message: 'success' };
  }

  @Delete('/:attachmentId')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Delete an attachment; 409 when it is linked to something that keeps it' })
  async delete(@Req() req: RequestWithUser, @Param('errandId') errandId: string, @Param('attachmentId') attachmentId: string): Promise<void> {
    assertIds(errandId, attachmentId);

    await this.apiService.delete<unknown>({ url: supportErrandsPath(errandId, 'attachments', attachmentId), sentBy: req.user });
  }
}
