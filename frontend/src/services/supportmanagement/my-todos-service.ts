import { SupportTodo, SupportTodoListApiResponse } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

/** The to-dos the user is responsible for that are not done, on any open errand. */
export const getMyTodos = (): Promise<SupportTodo[]> =>
  apiService.get<SupportTodoListApiResponse>('supportmanagement/todos').then((res) => res.data.data);
