import { Body, Controller, Delete, Get, HttpCode, OnUndefined, Param, Post, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { NewErrandRelationInput } from '@/dtos/relations/new-errand-relation.input';
import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { ErrandRelationApiResponse, ErrandRelationListApiResponse } from '@/responses/relations/errand-relation.response';
import ApiService from '@/services/api.service';
import { createErrandRelation, listErrandRelations, removeErrandRelation } from '@/services/relations/relations.service';
import { assertUuid } from '@/utils/assert-uuid';
import { STRICT_VALIDATION } from '@/utils/strict-validation';

@Controller('/supportmanagement/errands/:errandId/relations')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class ErrandRelationController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({ summary: "The errand's relations to errands in any system, both those it made and those made to it" })
  @ResponseSchema(ErrandRelationListApiResponse)
  async list(@Req() req: RequestWithUser, @Param('errandId') errandId: string): Promise<ErrandRelationListApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await listErrandRelations(this.apiService, errandId, req.user), message: 'success' };
  }

  @Post('/')
  @HttpCode(201)
  @OpenAPI({
    summary: 'Link the errand with another, found with GET /casestatus/errands',
    description: 'An errand NOT does not show answers 404, and one the errand is already related to 409.',
  })
  @ResponseSchema(ErrandRelationApiResponse, { statusCode: 201 })
  async create(
    @Req() req: RequestWithUser,
    @Param('errandId') errandId: string,
    @Body(STRICT_VALIDATION) input: NewErrandRelationInput,
  ): Promise<ErrandRelationApiResponse> {
    assertUuid(errandId, 'errandId');

    return { data: await createErrandRelation(this.apiService, errandId, input, req.user), message: 'success' };
  }

  @Delete('/:relationId')
  @OnUndefined(204)
  @OpenAPI({ summary: 'Remove a link the errand made; other relations give 403' })
  async delete(@Req() req: RequestWithUser, @Param('errandId') errandId: string, @Param('relationId') relationId: string): Promise<void> {
    assertUuid(errandId, 'errandId');
    assertUuid(relationId, 'relationId');

    await removeErrandRelation(this.apiService, errandId, relationId, req.user);
  }
}
