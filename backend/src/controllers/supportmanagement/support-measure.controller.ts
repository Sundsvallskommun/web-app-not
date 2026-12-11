import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, UploadedFile, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { NewSupportMeasureInput, UpdateSupportMeasureInput } from '@/dtos/supportmanagement/support-measure.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  SupportErrandVersionApiResponse,
  SupportMeasureAttachmentCreatedApiResponse,
  SupportMeasureListApiResponse,
  SupportMeasureWrittenApiResponse,
} from '@/responses/supportmanagement/support-measure.response';
import ApiService from '@/services/api.service';
import {
  createSupportMeasure,
  deleteSupportMeasure,
  listSupportMeasures,
  MeasureWrite,
  removeSupportMeasureAttachment,
  updateSupportMeasure,
  uploadSupportMeasureAttachment,
} from '@/services/supportmanagement/support-measure.service';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { attachmentUploadOptions } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const WRITE_RULES =
  'If-Match must carry the version of the errand the change is based on, as a quoted number ("3"); every measure write ' +
  'changes it, so it also guards the measures. An errand changed since then answers 412. Anyone may write on an open ' +
  'errand, whoever its handler is; a closed errand gives 403. The answer carries the errand version after the write: ' +
  'keep it for the next write.';

const assertIds = (errandId: string, measureId?: string, attachmentId?: string): void => {
  assertUuid(errandId, 'errandId');
  if (measureId !== undefined) {
    assertUuid(measureId, 'measureId');
  }
  if (attachmentId !== undefined) {
    assertUuid(attachmentId, 'attachmentId');
  }
};

@Controller('/supportmanagement/errands/:errandId/measures')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportMeasureController {
  private readonly apiService = new ApiService();

  /** Read raw: @HeaderParam would JSON-parse the value and turn "3" into 3. */
  private writeOf(req: RequestWithUser, errandId: string): MeasureWrite {
    return { apiService: this.apiService, errandId, ifMatch: assertIfMatch(req.get('if-match')), user: req.user };
  }

  @Get('/')
  @OpenAPI({ summary: "The errand's measures, with their files: to-dos (INTERNAL) and actions for the customer (EXTERNAL)" })
  @ResponseSchema(SupportMeasureListApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportMeasureListApiResponse> {
    assertIds(errandId);

    return { data: await listSupportMeasures(this.apiService, errandId, req.user), message: 'success' };
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({ summary: 'Add a measure to the errand', description: WRITE_RULES })
  @ResponseSchema(SupportMeasureWrittenApiResponse, { statusCode: 201 })
  async create(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: NewSupportMeasureInput,
  ): Promise<SupportMeasureWrittenApiResponse> {
    assertIds(errandId);

    return { data: await createSupportMeasure(this.writeOf(req, errandId), input), message: 'success' };
  }

  @Patch('/:measureId')
  @OpenAPI({ summary: 'Change a measure; send only the fields that change', description: WRITE_RULES })
  @ResponseSchema(SupportMeasureWrittenApiResponse)
  async update(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('measureId') measureId: string,
    @Body(STRICT_VALIDATION) input: UpdateSupportMeasureInput,
  ): Promise<SupportMeasureWrittenApiResponse> {
    assertIds(errandId, measureId);

    return { data: await updateSupportMeasure(this.writeOf(req, errandId), measureId, input), message: 'success' };
  }

  @Delete('/:measureId')
  @OpenAPI({ summary: 'Remove a measure; files linked to it stay on the errand', description: WRITE_RULES })
  @ResponseSchema(SupportErrandVersionApiResponse)
  async delete(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('measureId') measureId: string,
  ): Promise<SupportErrandVersionApiResponse> {
    assertIds(errandId, measureId);

    return { data: await deleteSupportMeasure(this.writeOf(req, errandId), measureId), message: 'success' };
  }

  @Post('/:measureId/attachments')
  @HttpCode(201)
  @OpenAPI({ summary: 'Upload a file to the measure; it is saved on the errand, linked to the measure', description: WRITE_RULES })
  @ResponseSchema(SupportMeasureAttachmentCreatedApiResponse, { statusCode: 201 })
  async uploadAttachment(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('measureId') measureId: string,
    @UploadedFile('file', { options: attachmentUploadOptions, required: true }) file: Express.Multer.File,
  ): Promise<SupportMeasureAttachmentCreatedApiResponse> {
    assertIds(errandId, measureId);

    return { data: await uploadSupportMeasureAttachment(this.writeOf(req, errandId), measureId, file), message: 'success' };
  }

  @Delete('/:measureId/attachments/:attachmentId')
  @OpenAPI({ summary: 'Unlink a file from the measure; it stays on the errand', description: WRITE_RULES })
  @ResponseSchema(SupportErrandVersionApiResponse)
  async removeAttachment(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('measureId') measureId: string,
    @Param('attachmentId') attachmentId: string,
  ): Promise<SupportErrandVersionApiResponse> {
    assertIds(errandId, measureId, attachmentId);

    return { data: await removeSupportMeasureAttachment(this.writeOf(req, errandId), measureId, attachmentId), message: 'success' };
  }
}
