import { supportErrandsPath } from '@/config/supportmanagement';
import { Errand } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { withStakeholderKeys } from '@/utils/stakeholder-key';

import { placesFromParameters } from './place-parameters';
import { withStakeholderNumbers } from './stakeholder-numbers';
import { withMeasureFiles } from './support-measure.service';

/** The errand as the frontend gets it: stakeholders with their keys and numbers, measures with their files, and its places read from its parameters. */
export const enrichErrand = async <ErrandType extends Pick<Errand, 'id' | 'stakeholders' | 'parameters' | 'measures'>>(
  apiService: ApiService,
  errand: ErrandType,
  user: User,
) => ({
  ...(await withStakeholderNumbers(apiService, withStakeholderKeys(await withMeasureFiles(apiService, errand, user)), user)),
  places: placesFromParameters(errand.parameters ?? []),
});

/** Reads the errand and enriches it. After a write, this is how the client gets the version the write left. */
export const getEnrichedErrand = async (apiService: ApiService, errandId: string, user: User) => {
  const res = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  return enrichErrand(apiService, res.data, user);
};
