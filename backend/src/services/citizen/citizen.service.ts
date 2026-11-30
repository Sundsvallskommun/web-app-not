import { citizenPath } from '@/config/citizen';
import { CitizenExtended, PersonGuidBatch } from '@/data-contracts/citizen/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

/**
 * The party id of the person with this personal number, or undefined when there is none. Uses the
 * batch endpoint so the personal number travels in the request body: request URLs are logged.
 */
export const getPartyIdByPersonNumber = async (apiService: ApiService, personNumber: string, user: User): Promise<string | undefined> => {
  const res = await apiService.post<PersonGuidBatch[]>({ url: citizenPath('guid', 'batch'), data: [personNumber], sentBy: user });
  return res.data.find(result => result.success)?.personId ?? undefined;
};

export const getCitizen = async (apiService: ApiService, partyId: string, user: User): Promise<CitizenExtended> => {
  const res = await apiService.get<CitizenExtended>({ url: citizenPath(partyId), sentBy: user });
  return res.data;
};

/** Citizen answers with the bare personal number, which may arrive as a JSON number. */
export const getPersonNumber = async (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> => {
  const res = await apiService.get<unknown>({ url: citizenPath(partyId, 'personnumber'), sentBy: user });
  const personNumber = typeof res.data === 'string' || typeof res.data === 'number' ? String(res.data) : '';
  return personNumber || undefined;
};
