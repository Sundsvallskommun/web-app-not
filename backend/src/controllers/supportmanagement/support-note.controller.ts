import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  OnUndefined,
  Param,
  Patch,
  Post,
  QueryParams,
  Req,
  UploadedFile,
  UseBefore,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { NewSupportNoteInput, SupportNoteListQuery, UpdateSupportNoteInput } from '@/dtos/supportmanagement/support-note.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportAttachmentCreatedApiResponse } from '@/responses/supportmanagement/support-attachment.response';
import {
  SupportNoteApiResponse,
  SupportNoteCreatedApiResponse,
  SupportNotePageApiResponse,
} from '@/responses/supportmanagement/support-note.response';
import ApiService from '@/services/api.service';
import {
  createSupportNote,
  deleteSupportNote,
  listSupportNotes,
  removeSupportNoteAttachment,
  updateSupportNote,
  uploadSupportNoteAttachment,
} from '@/services/supportmanagement/support-note.service';
import { assertIfMatch } from '@/utils/assert-if-match';
import { assertUuid } from '@/utils/assert-uuid';
import { attachmentUploadOptions } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const WRITE_RULES =
  'Anyone may write on an open errand, whoever its handler is; a closed errand gives 403. A note write leaves the errand version alone.';

const VERSIONED_WRITE_RULES =
  `${WRITE_RULES} If-Match must carry the version of the note the change is based on, as a quoted number ("3"); ` +
  'a note changed since then answers 412.';

const assertIds = (errandId: string, noteId?: string, attachmentId?: string): void => {
  assertUuid(errandId, 'errandId');
  if (noteId !== undefined) {
    assertUuid(noteId, 'noteId');
  }
  if (attachmentId !== undefined) {
    assertUuid(attachmentId, 'attachmentId');
  }
};

@Controller('/supportmanagement/errands/:errandId/notes')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportNoteController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "A page of the errand's notes, newest first; pages count from 1, as in the _meta returned" })
  @ResponseSchema(SupportNotePageApiResponse)
  async list(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @QueryParams(STRICT_VALIDATION) query: SupportNoteListQuery,
  ): Promise<SupportNotePageApiResponse> {
    assertIds(errandId);

    return { data: await listSupportNotes(this.apiService, errandId, query, req.user), message: 'success' };
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({ summary: 'Write a note on the errand', description: WRITE_RULES })
  @ResponseSchema(SupportNoteCreatedApiResponse, { statusCode: 201 })
  async create(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: NewSupportNoteInput,
  ): Promise<SupportNoteCreatedApiResponse> {
    assertIds(errandId);

    return { data: { id: await createSupportNote(this.apiService, errandId, input, req.user) }, message: 'success' };
  }

  @Patch('/:noteId')
  @OpenAPI({ summary: 'Change a note; send only the fields that change', description: VERSIONED_WRITE_RULES })
  @ResponseSchema(SupportNoteApiResponse)
  async update(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('noteId') noteId: string,
    @Body(STRICT_VALIDATION) input: UpdateSupportNoteInput,
  ): Promise<SupportNoteApiResponse> {
    assertIds(errandId, noteId);
    // Read raw: @HeaderParam would JSON-parse the value and turn "3" into 3.
    const ifMatch = assertIfMatch(req.get('if-match'), 'note');

    return { data: await updateSupportNote(this.apiService, errandId, noteId, input, ifMatch, req.user), message: 'success' };
  }

  @Delete('/:noteId')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Remove a note; files linked to it stay on the errand', description: VERSIONED_WRITE_RULES })
  async delete(@Req() req: RequestWithUser, @Param('errandId') errandId: string, @Param('noteId') noteId: string): Promise<void> {
    assertIds(errandId, noteId);
    const ifMatch = assertIfMatch(req.get('if-match'), 'note');

    await deleteSupportNote(this.apiService, errandId, noteId, ifMatch, req.user);
  }

  @Post('/:noteId/attachments')
  @HttpCode(201)
  @OpenAPI({ summary: 'Upload a file to the note; it is saved on the errand, linked to the note', description: WRITE_RULES })
  @ResponseSchema(SupportAttachmentCreatedApiResponse, { statusCode: 201 })
  async uploadAttachment(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('noteId') noteId: string,
    @UploadedFile('file', { options: attachmentUploadOptions, required: true }) file: Express.Multer.File,
  ): Promise<SupportAttachmentCreatedApiResponse> {
    assertIds(errandId, noteId);

    return { data: { id: await uploadSupportNoteAttachment(this.apiService, errandId, noteId, file, req.user) }, message: 'success' };
  }

  @Delete('/:noteId/attachments/:attachmentId')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Unlink a file from the note; it stays on the errand', description: WRITE_RULES })
  async removeAttachment(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('noteId') noteId: string,
    @Param('attachmentId') attachmentId: string,
  ): Promise<void> {
    assertIds(errandId, noteId, attachmentId);

    await removeSupportNoteAttachment(this.apiService, errandId, noteId, attachmentId, req.user);
  }
}
