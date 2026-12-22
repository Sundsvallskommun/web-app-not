import { isUUID } from 'class-validator';

import { supportErrandsPath } from '@/config/supportmanagement';
import { Errand, IdentifierTypeEnum, Message, PageMessage } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getCitizen } from '@/services/citizen/citizen.service';
import { isProtectedIdentity } from '@/services/citizen/protected-identity';
import { getEmployee } from '@/services/employee/employee.service';
import { logger } from '@/utils/logger';
import { isUpstreamStatus } from '@/utils/upstream-status';

type MessageWithSender = Message & { senderName?: string };

/** The people who wrote in the conversation and are not stakeholders on the errand, such as one writing for an organization. */
const writersToLookUp = async (apiService: ApiService, errandId: string, messages: Message[], user: User): Promise<string[]> => {
  const writers = new Set(
    messages.flatMap(({ createdBy }) => (createdBy?.type === IdentifierTypeEnum.PartyId && isUUID(createdBy.value) ? [createdBy.value] : [])),
  );
  if (writers.size === 0) return [];
  const errand = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  const stakeholderIds = new Set((errand.data.stakeholders ?? []).map(({ externalId }) => externalId));
  return [...writers].filter(partyId => !stakeholderIds.has(partyId));
};

/**
 * The person's name, or undefined when it is not to be shown or can't be had: a protected identity, one Citizen
 * doesn't know, or a lookup that failed, which is logged so the conversation can still be read. Every lookup is audited.
 */
const nameOf = async (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> => {
  try {
    const citizen = await getCitizen(apiService, partyId, user);
    auditPersonLookup(user, 'found', partyId);
    if (isProtectedIdentity(citizen)) return undefined;
    return [citizen.givenname, citizen.lastname].filter(Boolean).join(' ') || undefined;
  } catch (error) {
    if (isUpstreamStatus(error, 404)) {
      auditPersonLookup(user, 'not found', partyId);
      return undefined;
    }
    auditPersonLookup(user, 'failed', partyId);
    logger.error(`Could not look up the name of party ${partyId}, shown without it: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
};

/** The handlers who wrote, other than the signed-in one, such as those of a related errand in another department. */
const handlersToLookUp = (messages: Message[], user: User): string[] => [
  ...new Set(
    messages.flatMap(({ createdBy }) =>
      createdBy?.type === IdentifierTypeEnum.AdAccount && createdBy.value !== user.username ? [createdBy.value] : [],
    ),
  ),
];

/** The handler's name from Employee, or undefined when it can't be had: one Employee doesn't know, or a lookup that failed, which is logged. */
const handlerNameOf = async (apiService: ApiService, adAccount: string, user: User): Promise<string | undefined> => {
  try {
    const employee = await getEmployee(apiService, adAccount, user);
    return [employee.givenname, employee.lastname].filter(Boolean).join(' ') || undefined;
  } catch (error) {
    if (!isUpstreamStatus(error, 404)) {
      logger.error(`Could not look up the name of handler ${adAccount}, shown without it: ${error instanceof Error ? error.message : String(error)}`);
    }
    return undefined;
  }
};

/**
 * The page with the name of each writer the client could not otherwise name: a person who is not a stakeholder, or
 * another handler. Stakeholders are named by the client from the errand, and the signed-in handler from their session.
 */
export const withSenderNames = async (
  apiService: ApiService,
  errandId: string,
  page: PageMessage,
  user: User,
): Promise<PageMessage & { content?: MessageWithSender[] }> => {
  const messages = page.content ?? [];
  const partyIds = await writersToLookUp(apiService, errandId, messages, user);
  const adAccounts = handlersToLookUp(messages, user);
  if (partyIds.length === 0 && adAccounts.length === 0) return page;
  const names = new Map(
    await Promise.all([
      ...partyIds.map(async partyId => [partyId, await nameOf(apiService, partyId, user)] as const),
      ...adAccounts.map(async adAccount => [adAccount, await handlerNameOf(apiService, adAccount, user)] as const),
    ]),
  );
  return {
    ...page,
    content: messages.map(message => {
      const senderName = message.createdBy ? names.get(message.createdBy.value) : undefined;
      return senderName ? { ...message, senderName } : message;
    }),
  };
};
