import { Response } from 'express';
import { Body, Controller, Get, OnUndefined, Param, Post, QueryParams, Req, Res, UploadedFiles, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { ATTACHMENT_STALL_TIMEOUT_MS } from '@/config/supportmanagement';
import { Conversation, ConversationReadByCount, MarkAsReadRequest, PageMessage } from '@/data-contracts/supportmanagement/data-contracts';
import {
  MarkConversationMessagesReadInput,
  SupportConversationInput,
  SupportConversationMessageInput,
  SupportConversationMessageListQuery,
  SupportConversationReadCountQuery,
} from '@/dtos/supportmanagement/support-conversation.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import {
  SupportConversationApiResponse,
  SupportConversationCreatedApiResponse,
  SupportConversationListApiResponse,
  SupportConversationMessagePageApiResponse,
  SupportConversationReadCountListApiResponse,
} from '@/responses/supportmanagement/support-conversation.response';
import ApiService from '@/services/api.service';
import {
  conversationsPath,
  findOrCreateSupportConversation,
  sendSupportConversationMessage,
} from '@/services/supportmanagement/support-conversation.service';
import { withSenderNames } from '@/services/supportmanagement/support-conversation-senders';
import { assertUuid } from '@/utils/assert-uuid';
import { attachmentContentDisposition, DOWNLOAD_SECURITY_HEADERS, messageUploadOptions, safeContentType } from '@/utils/file-upload';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

const WHO_MAY_WRITE =
  'Anyone may write on an open errand, whoever its handler is; a closed errand gives 403, and a draft errand 409. ' +
  'An EXTERNAL conversation (Mina sidor) also gets 409 on an errand without ' +
  'any case owner (PRIMARY) with a partyId, or from an internal e-service.';

const assertIds = (errandId: string, conversationId?: string): void => {
  assertUuid(errandId, 'errandId');
  if (conversationId !== undefined) {
    assertUuid(conversationId, 'conversationId');
  }
};

@Controller('/supportmanagement/errands/:errandId/conversations')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportConversationController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "List the errand's conversations" })
  @ResponseSchema(SupportConversationListApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<SupportConversationListApiResponse> {
    assertIds(errandId);

    const res = await this.apiService.get<Conversation[]>({ url: conversationsPath(errandId), sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  // Before '/:conversationId', or that route would take 'count-read-by' for an id.
  @Get('/count-read-by')
  @OpenAPI({ summary: 'How many messages each conversation has, and how many of them each reader has read' })
  @ResponseSchema(SupportConversationReadCountListApiResponse)
  async readCounts(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @QueryParams(STRICT_VALIDATION) { includeSystemMessages, conversationId }: SupportConversationReadCountQuery,
  ): Promise<SupportConversationReadCountListApiResponse> {
    assertIds(errandId);

    const params = { includeSystemMessages: includeSystemMessages ?? false, ...(conversationId && { conversationId }) };
    const res = await this.apiService.get<ConversationReadByCount[]>({ url: conversationsPath(errandId, 'count-read-by'), params, sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Post('/')
  @OpenAPI({
    summary: "The errand's conversation of this kind, started if there is none yet",
    description:
      'An errand holds one EXTERNAL conversation, and one INTERNAL conversation per set of relationIds, as in Draken; ' +
      'an INTERNAL conversation needs at least one relation, such as one to a linked errand; a new one only relations ' +
      'of the errand (else 400). ' +
      `200 with the one already there, 201 with a new one. ${WHO_MAY_WRITE}`,
  })
  @ResponseSchema(SupportConversationCreatedApiResponse, { statusCode: 201 })
  @ResponseSchema(SupportConversationCreatedApiResponse)
  async findOrCreate(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: SupportConversationInput,
    @Res() response: Response,
  ): Promise<SupportConversationCreatedApiResponse> {
    assertIds(errandId);

    const { id, created } = await findOrCreateSupportConversation(this.apiService, errandId, input, req.user);
    // No @HttpCode: routing-controllers would set it over this.
    response.status(created ? 201 : 200);
    return { data: { id }, message: 'success' };
  }

  @Get('/:conversationId')
  @OpenAPI({ summary: 'One conversation' })
  @ResponseSchema(SupportConversationApiResponse)
  async get(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('conversationId') conversationId: string,
  ): Promise<SupportConversationApiResponse> {
    assertIds(errandId, conversationId);

    const res = await this.apiService.get<Conversation>({ url: conversationsPath(errandId, conversationId), sentBy: req.user });
    return { data: res.data, message: 'success' };
  }

  @Get('/:conversationId/messages')
  @OpenAPI({
    summary: "A page of the conversation's messages; pages count from 0, as the page returned does",
    description:
      'A message written by a person who is not a stakeholder, such as one writing for an organization, gets senderName ' +
      'from Citizen; every such lookup is audited. A message written by another handler than the signed-in one gets ' +
      'senderName from Employee.',
  })
  @ResponseSchema(SupportConversationMessagePageApiResponse)
  async messages(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('conversationId') conversationId: string,
    @QueryParams(STRICT_VALIDATION) { page, size, direction }: SupportConversationMessageListQuery,
  ): Promise<SupportConversationMessagePageApiResponse> {
    assertIds(errandId, conversationId);

    // Always sorted: unsorted, MessageExchange pages in no particular order, and a page would hold any messages.
    const params = {
      ...(page !== undefined && { page }),
      ...(size !== undefined && { size }),
      sort: `created,${direction ?? 'desc'}`,
    };
    const res = await this.apiService.get<PageMessage>({ url: conversationsPath(errandId, conversationId, 'messages'), params, sentBy: req.user });
    return { data: await withSenderNames(this.apiService, errandId, res.data, req.user), message: 'success' };
  }

  @Post('/:conversationId/messages')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Write in the conversation, with new files and attachments already on the errand', description: WHO_MAY_WRITE })
  async sendMessage(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('conversationId') conversationId: string,
    @UploadedFiles('files', { options: messageUploadOptions, required: false }) files: Express.Multer.File[] | undefined,
    @Body(STRICT_VALIDATION) input: SupportConversationMessageInput,
  ): Promise<void> {
    assertIds(errandId, conversationId);

    await sendSupportConversationMessage(this.apiService, errandId, conversationId, input, files, req.user);
  }

  @Post('/:conversationId/messages/mark-as-read')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Mark messages as read by the errand' })
  async markAsRead(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('conversationId') conversationId: string,
    @Body(STRICT_VALIDATION) { messageIds }: MarkConversationMessagesReadInput,
  ): Promise<void> {
    assertIds(errandId, conversationId);

    const data: MarkAsReadRequest = { messageIds };
    await this.apiService.post<unknown>({ url: conversationsPath(errandId, conversationId, 'messages', 'mark-as-read'), data, sentBy: req.user });
  }

  @Get('/:conversationId/messages/:messageId/attachments/:attachmentId')
  @OpenAPI({
    summary: "Download a conversation message's attachment as a file",
    responses: { '200': { description: 'The file', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } } },
  })
  async download(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
    @Param('attachmentId') attachmentId: string,
    @Res() response: Response,
  ): Promise<Response> {
    assertIds(errandId, conversationId);
    assertUuid(messageId, 'messageId');
    assertUuid(attachmentId, 'attachmentId');

    const res = await this.apiService.get<ArrayBuffer>({
      url: conversationsPath(errandId, conversationId, 'messages', messageId, 'attachments', attachmentId),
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
}
