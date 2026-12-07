import { CLOSED_ERRAND_STATUSES, NEW_STATUS, ONGOING_STATUS } from '@/config/supportmanagement';
import { Errand } from '@/data-contracts/supportmanagement/data-contracts';
import { UpdateSupportErrandDto } from '@/dtos/supportmanagement/update-support-errand.dto';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';

/** What a rule may judge by. `errand` is the errand as saved, before the changes. */
export interface ErrandUpdate {
  errand: Pick<Errand, 'assignedUserId' | 'priority' | 'status'>;
  changes: UpdateSupportErrandDto;
  user: User;
}

/** Why the update is refused, or undefined when this rule has nothing against it. */
type ErrandUpdateRule = (update: ErrandUpdate) => string | undefined;

const isHandler = ({ errand, user }: ErrandUpdate): boolean =>
  !!errand.assignedUserId && errand.assignedUserId.toLowerCase() === user.username.toLowerCase();

const changesPriority = ({ errand, changes }: ErrandUpdate): boolean => changes.priority !== undefined && changes.priority !== errand.priority;

const changesStatus = ({ errand, changes }: ErrandUpdate): boolean => changes.status !== undefined && changes.status !== errand.status;

/** Assigning a new errand starts it, so taking or handing it out may move it from NEW to ONGOING. */
const startsByAssigning = ({ errand, changes }: ErrandUpdate): boolean =>
  changes.assignedUserId !== undefined && errand.status === NEW_STATUS && changes.status === ONGOING_STATUS;

const reopens = ({ errand, changes }: ErrandUpdate): boolean =>
  !!errand.status && CLOSED_ERRAND_STATUSES.has(errand.status) && changes.status === ONGOING_STATUS;

const onlyHandlerChangesPriority: ErrandUpdateRule = update =>
  changesPriority(update) && !isHandler(update) ? "Only the errand's handler can change its priority" : undefined;

const onlyHandlerChangesStatus: ErrandUpdateRule = update =>
  changesStatus(update) && !isHandler(update) && !startsByAssigning(update) && !reopens(update)
    ? "Only the errand's handler can change its status"
    : undefined;

/** Every errand update must pass all of these. */
const ERRAND_UPDATE_RULES: readonly ErrandUpdateRule[] = [onlyHandlerChangesPriority, onlyHandlerChangesStatus];

/** Whether the saved errand must be read to judge the update. */
export const needsErrandForRules = (changes: UpdateSupportErrandDto): boolean => changes.priority !== undefined || changes.status !== undefined;

/** Refuses the update with 403 and the first rule's reason, if any rule has one. */
export const assertErrandUpdateAllowed = (update: ErrandUpdate): void => {
  const reason = ERRAND_UPDATE_RULES.map(rule => rule(update)).find(Boolean);
  if (reason) {
    throw new HttpException(403, reason);
  }
};
