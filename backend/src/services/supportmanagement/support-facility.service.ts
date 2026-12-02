import { supportErrandsPath } from '@/config/supportmanagement';
import { Parameter } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportFacility } from '@/responses/supportmanagement/support-facility.response';
import ApiService from '@/services/api.service';

import { facilitiesFromParameters, facilityParameters, isFacilityParameter } from './facility-parameters';

const getParameters = async (apiService: ApiService, errandId: string, user: User): Promise<Parameter[]> => {
  const res = await apiService.get<Parameter[]>({ url: supportErrandsPath(errandId, 'parameters'), sentBy: user });
  return res.data;
};

/** SupportManagement sets `version` and refuses it on writes. */
const withoutVersion = ({ version: _version, ...parameter }: Parameter): Omit<Parameter, 'version'> => parameter;

export const getFacilities = async (apiService: ApiService, errandId: string, user: User): Promise<SupportFacility[]> =>
  facilitiesFromParameters(await getParameters(apiService, errandId, user));

/**
 * Replaces the errand's facilities, leaving every other parameter as it is.
 *
 * Once the facility parameters exist they are written one key at a time, which touches nothing else. Writing the
 * whole list instead replaces it, so a parameter someone else added between our read and our write would be lost.
 * A key can only be created through the whole list, though, so the first save - and one on a Draken errand, which has
 * no coordinate keys - writes the whole list once, with the other parameters as just read.
 */
export const saveFacilities = async (
  apiService: ApiService,
  errandId: string,
  facilities: SupportFacility[],
  user: User,
): Promise<SupportFacility[]> => {
  const existing = await getParameters(apiService, errandId, user);
  const wanted = facilityParameters(facilities);
  const existingKeys = new Set(existing.map(parameter => parameter.key));

  if (wanted.every(parameter => existingKeys.has(parameter.key))) {
    await Promise.all(
      wanted.map(({ key, values }) =>
        apiService.patch<Parameter>({ url: supportErrandsPath(errandId, 'parameters', key), data: values, sentBy: user }),
      ),
    );
  } else {
    const others = existing.filter(parameter => !isFacilityParameter(parameter)).map(withoutVersion);
    await apiService.patch<Parameter[]>({ url: supportErrandsPath(errandId, 'parameters'), data: [...others, ...wanted], sentBy: user });
  }

  return facilitiesFromParameters(wanted);
};

/**
 * The parameters to send with an errand update. SupportManagement replaces all of an errand's parameters with what an
 * update sends, so the errand's saved facility parameters are added back: they are only ever written by saveFacilities,
 * and an update that sends one is refused.
 */
export const withSavedFacilityParameters = async (
  apiService: ApiService,
  errandId: string,
  parameters: Omit<Parameter, 'version'>[],
  user: User,
): Promise<Omit<Parameter, 'version'>[]> => {
  const facilityKeys = parameters.filter(isFacilityParameter).map(parameter => parameter.key);
  if (facilityKeys.length > 0) {
    throw new HttpException(400, `parameters must not hold facility keys (${facilityKeys.join(', ')}); save facilities through /facilities`);
  }

  const saved = (await getParameters(apiService, errandId, user)).filter(isFacilityParameter).map(withoutVersion);
  return [...parameters, ...saved];
};
