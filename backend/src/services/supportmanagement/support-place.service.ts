import { supportErrandsPath } from '@/config/supportmanagement';
import { Parameter } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportPlace } from '@/responses/supportmanagement/support-place.response';
import ApiService from '@/services/api.service';

import { isPlaceParameter, placeParameters, placesFromParameters } from './place-parameters';

const getParameters = async (apiService: ApiService, errandId: string, user: User): Promise<Parameter[]> => {
  const res = await apiService.get<Parameter[]>({ url: supportErrandsPath(errandId, 'parameters'), sentBy: user });
  return res.data;
};

/** SupportManagement sets `version` and refuses it on writes. */
const withoutVersion = ({ version: _version, ...parameter }: Parameter): Omit<Parameter, 'version'> => parameter;

export const getPlaces = async (apiService: ApiService, errandId: string, user: User): Promise<SupportPlace[]> =>
  placesFromParameters(await getParameters(apiService, errandId, user));

/**
 * Replaces the errand's places, leaving every other parameter as it is.
 *
 * Once the place parameters exist they are written one key at a time, which touches nothing else. Writing the
 * whole list instead replaces it, so a parameter someone else added between our read and our write would be lost.
 * A key can only be created through the whole list, though, so the first save - and one on a Draken errand, which has
 * no coordinate keys - writes the whole list once, with the other parameters as just read.
 */
export const savePlaces = async (apiService: ApiService, errandId: string, places: SupportPlace[], user: User): Promise<SupportPlace[]> => {
  const existing = await getParameters(apiService, errandId, user);
  const wanted = placeParameters(places);
  const existingKeys = new Set(existing.map(parameter => parameter.key));

  if (wanted.every(parameter => existingKeys.has(parameter.key))) {
    await Promise.all(
      wanted.map(({ key, values }) =>
        apiService.patch<Parameter>({ url: supportErrandsPath(errandId, 'parameters', key), data: values, sentBy: user }),
      ),
    );
  } else {
    const others = existing.filter(parameter => !isPlaceParameter(parameter)).map(withoutVersion);
    await apiService.patch<Parameter[]>({ url: supportErrandsPath(errandId, 'parameters'), data: [...others, ...wanted], sentBy: user });
  }

  return placesFromParameters(wanted);
};

/**
 * The parameters to send with an errand update. SupportManagement replaces all of an errand's parameters with what an
 * update sends, so the errand's saved place parameters are added back: they are only ever written by savePlaces,
 * and an update that sends one is refused.
 */
export const withSavedPlaceParameters = async (
  apiService: ApiService,
  errandId: string,
  parameters: Omit<Parameter, 'version'>[],
  user: User,
): Promise<Omit<Parameter, 'version'>[]> => {
  const placeKeys = parameters.filter(isPlaceParameter).map(parameter => parameter.key);
  if (placeKeys.length > 0) {
    throw new HttpException(400, `parameters must not hold place keys (${placeKeys.join(', ')}); save places through /places`);
  }

  const saved = (await getParameters(apiService, errandId, user)).filter(isPlaceParameter).map(withoutVersion);
  return [...parameters, ...saved];
};
