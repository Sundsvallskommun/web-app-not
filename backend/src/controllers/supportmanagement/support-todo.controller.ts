import { Controller, Get, Req, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { RequestWithUser } from '@/interfaces/auth.interface';
import authMiddleware from '@/middlewares/auth.middleware';
import { hasPermissions } from '@/middlewares/permissions.middleware';
import { SupportTodoListApiResponse } from '@/responses/supportmanagement/support-todo.response';
import ApiService from '@/services/api.service';
import { listMyTodos } from '@/services/supportmanagement/my-todos.service';

@Controller('/supportmanagement/todos')
@UseBefore(authMiddleware, hasPermissions(['canEditSupportManagement']))
export class SupportTodoController {
  private readonly apiService = new ApiService();

  @Get('/')
  @OpenAPI({
    summary: "The user's open to-dos: INTERNAL measures they are responsible for, on any open errand",
    description: "Each comes with its errand's id, number, title and version; write to it through the errand's measure routes.",
  })
  @ResponseSchema(SupportTodoListApiResponse)
  async mine(@Req() req: RequestWithUser): Promise<SupportTodoListApiResponse> {
    return { data: await listMyTodos(this.apiService, req.user), message: 'success' };
  }
}
