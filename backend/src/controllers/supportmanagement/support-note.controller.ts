import { Body, Controller, Delete, Get, HttpCode, OnUndefined, Param, Patch, Post, QueryParams, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { DEFAULT_NOTES_PAGE_SIZE, NOTE_CONTEXT, SupportNoteType } from '@/config/support-notes';
import { supportErrandsPath } from '@/config/supportmanagement';
import { FindErrandNotesResponse } from '@/data-contracts/supportmanagement/data-contracts';
import { NewSupportNoteInput, SupportNoteListQuery, UpdateSupportNoteInput } from '@/dtos/supportmanagement/support-note.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  SupportNoteApiResponse,
  SupportNoteCreatedApiResponse,
  SupportNotePageApiResponse,
} from '@/responses/supportmanagement/support-note.response';
import ApiService from '@/services/api.service';
import { createSupportNote, deleteSupportNote, updateSupportNote } from '@/services/supportmanagement/support-note.service';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const assertIds = (errandId: string, noteId?: string): void => {
  assertUuid(errandId, 'errandId');
  if (noteId !== undefined) {
    assertUuid(noteId, 'noteId');
  }
};

@Controller('/supportmanagement/errands/:errandId/notes')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportNoteController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "A page of the errand's notes of one kind; pages count from 1, as in the _meta returned" })
  @ResponseSchema(SupportNotePageApiResponse)
  async list(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @QueryParams(STRICT_VALIDATION) { noteType, page, limit }: SupportNoteListQuery,
  ): Promise<SupportNotePageApiResponse> {
    assertIds(errandId);

    const params = { context: NOTE_CONTEXT[noteType ?? SupportNoteType.INTERNAL], page: page ?? 1, limit: limit ?? DEFAULT_NOTES_PAGE_SIZE };
    const res = await this.apiService.get<FindErrandNotesResponse>({ url: supportErrandsPath(errandId, 'notes'), params, sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({ summary: 'Write a note on the errand' })
  @ResponseSchema(SupportNoteCreatedApiResponse, { statusCode: 201 })
  async create(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: NewSupportNoteInput,
  ): Promise<SupportNoteCreatedApiResponse> {
    assertIds(errandId);

    const id = await createSupportNote(this.apiService, errandId, input, req.user);
    return { data: { id }, message: 'success' };
  }

  @Patch('/:noteId')
  @OpenAPI({ summary: "Change a note's body and, optionally, its subject" })
  @ResponseSchema(SupportNoteApiResponse)
  async update(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('noteId') noteId: string,
    @Body(STRICT_VALIDATION) input: UpdateSupportNoteInput,
  ): Promise<SupportNoteApiResponse> {
    assertIds(errandId, noteId);

    const data = await updateSupportNote(this.apiService, errandId, noteId, input, req.user);
    return { data, message: 'success' };
  }

  @Delete('/:noteId')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Remove a note' })
  async delete(@Req() req: RequestWithUser, @Param('errandId') errandId: string, @Param('noteId') noteId: string): Promise<void> {
    assertIds(errandId, noteId);

    await deleteSupportNote(this.apiService, errandId, noteId, req.user);
  }
}
