import {
  CASE_MEANING_PARAMETER,
  CASEDATA_NEW_STATUS,
  casedataErrandsPath,
  CasedataRequestTarget,
  SUPPORT_ERRAND_NUMBER_PARAMETER,
} from '@/config/casedata';
import { SUPPORT_REQUEST_KEY_TAG } from '@/config/support-request';
import {
  Errand,
  ErrandChannelEnum,
  ErrandPriorityEnum,
  ExtraParameter,
  Facility,
  PageErrand,
  Stakeholder,
} from '@/data-contracts/case-data/data-contracts';
import { Priority } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import { SupportPlace } from '@/responses/supportmanagement/support-place.response';
import ApiService from '@/services/api.service';
import { getCasedataErrand } from '@/services/casedata/casedata.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

/** A Casedata errand that has been created: its id is known. */
export type CreatedCasedataErrand = Errand & { id: number };

/** What NOT's errand gives the Casedata errand an uppdrag creates. */
export interface CasedataRequestErrand {
  /** Casedata errands have no title: MEX keeps it in the extra parameter `caseMeaning`. */
  title: string;
  description?: string;
  priority?: Priority;
  /** NOT's errand number, saved on the new errand as Draken's forward saves it. */
  supportErrandNumber?: string;
  stakeholders: Stakeholder[];
  places: SupportPlace[];
  idempotencyKey: string;
}

/**
 * A place as a Casedata facility: its property and street, and the point clicked on the map. Casedata has no district,
 * so the district name is left behind.
 */
const toFacility = ({ propertyDesignation, street, lat, lon }: SupportPlace): Facility => ({
  address: {
    ...(propertyDesignation && { propertyDesignation }),
    ...(street && { street }),
    ...(lat !== undefined && lon !== undefined && { location: { latitude: lat, longitude: lon } }),
  },
});

const PRIORITIES: Readonly<Record<Priority, ErrandPriorityEnum>> = {
  [Priority.HIGH]: ErrandPriorityEnum.HIGH,
  [Priority.MEDIUM]: ErrandPriorityEnum.MEDIUM,
  [Priority.LOW]: ErrandPriorityEnum.LOW,
};

const hasRequestKey = (errand: Errand, idempotencyKey: string): boolean =>
  (errand.extraParameters ?? []).some(({ key, values }) => key === SUPPORT_REQUEST_KEY_TAG && (values ?? []).includes(idempotencyKey));

const isCreated = (errand: Errand): errand is CreatedCasedataErrand => typeof errand.id === 'number';

/**
 * The errand an earlier try of the same uppdrag created, found by the key in its extra parameters. Each hit is checked for
 * the key, so a filter Casedata did not apply cannot pass off another errand as this one.
 */
export const findCasedataRequestErrand = async (
  apiService: ApiService,
  namespace: string,
  idempotencyKey: string,
  user: User,
): Promise<CreatedCasedataErrand | undefined> => {
  const filter = `extraParameters.key:'${SUPPORT_REQUEST_KEY_TAG}' and extraParameters.values:'${idempotencyKey}'`;
  const { data } = await apiService.get<PageErrand>({ url: casedataErrandsPath(namespace), params: { filter, size: 1 }, sentBy: user });
  return (data.content ?? []).filter(isCreated).find(errand => hasRequestKey(errand, idempotencyKey));
};

/** The created errand read back for its number; only its id when it cannot be read, as it exists all the same. */
const readCreatedErrand = async (apiService: ApiService, namespace: string, createdId: number, user: User): Promise<CreatedCasedataErrand> => {
  try {
    const errand = await getCasedataErrand(apiService, namespace, String(createdId), user);
    return { ...errand, id: createdId };
  } catch (error) {
    logger.error(`The uppdrag errand ${namespace}/${String(createdId)} was created in Casedata but could not be read back`, error);
    return { id: createdId };
  }
};

/** Creates the uppdrag's errand in the Casedata namespace, tagged with the key, and reads it back for its number. */
export const createCasedataRequestErrand = async (
  apiService: ApiService,
  { namespace, caseType }: CasedataRequestTarget,
  { description, priority, supportErrandNumber, title, stakeholders, places, idempotencyKey }: CasedataRequestErrand,
  user: User,
): Promise<CreatedCasedataErrand> => {
  const status = { statusType: CASEDATA_NEW_STATUS, description: CASEDATA_NEW_STATUS };
  const extraParameters: ExtraParameter[] = [
    ...(supportErrandNumber ? [{ key: SUPPORT_ERRAND_NUMBER_PARAMETER, values: [supportErrandNumber] }] : []),
    { key: CASE_MEANING_PARAMETER, values: [title] },
    { key: SUPPORT_REQUEST_KEY_TAG, values: [idempotencyKey] },
  ];
  const newErrand: Errand = {
    caseType,
    channel: ErrandChannelEnum.WEB_UI,
    ...(priority && { priority: PRIORITIES[priority] }),
    ...(description && { description }),
    ...(stakeholders.length > 0 && { stakeholders }),
    ...(places.length > 0 && { facilities: places.map(toFacility) }),
    status,
    statuses: [status],
    extraParameters,
  };
  const created = await apiService.post<unknown>({ url: casedataErrandsPath(namespace), data: newErrand, sentBy: user });
  const createdId = Number(idFromLocation(created.location));
  if (!Number.isSafeInteger(createdId)) {
    logger.error(`An uppdrag errand may have been created in ${namespace} without a location; its ${SUPPORT_REQUEST_KEY_TAG} is ${idempotencyKey}`);
    throw new HttpException(502, 'Casedata did not say where the new errand is');
  }
  return readCreatedErrand(apiService, namespace, createdId, user);
};
