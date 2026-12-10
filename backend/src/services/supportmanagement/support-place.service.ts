import { supportErrandsPath } from '@/config/supportmanagement';
import { Errand, Parameter } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportPlace } from '@/responses/supportmanagement/support-place.response';
import ApiService from '@/services/api.service';

import { isPlaceParameter, placeParameters } from './place-parameters';

const getParameters = async (apiService: ApiService, errandId: string, user: User): Promise<Parameter[]> => {
  const res = await apiService.get<Parameter[]>({ url: supportErrandsPath(errandId, 'parameters'), sentBy: user });
  return res.data;
};

/** SupportManagement sets `version` and refuses it on writes. */
const withoutVersion = ({ version: _version, ...parameter }: Parameter): Omit<Parameter, 'version'> => parameter;

/**
 * Replaces the errand's places, leaving every other parameter as it is.
 *
 * SupportManagement replaces all of an errand's parameters on an update, so the update sends the other parameters as
 * just read along with the places. It is made against `etag`, the version the client read: a parameter, or anything
 * else, changed since then makes SupportManagement refuse it (412) instead of losing that change.
 */
export const savePlaces = async (apiService: ApiService, errandId: string, places: SupportPlace[], etag: string, user: User): Promise<void> => {
  const errand = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  const others = (errand.data.parameters ?? []).filter(parameter => !isPlaceParameter(parameter)).map(withoutVersion);
  await apiService.patch<Errand>({
    url: supportErrandsPath(errandId),
    data: { parameters: [...others, ...placeParameters(places)] },
    headers: { 'If-Match': etag },
    sentBy: user,
  });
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
