import { isUUID } from 'class-validator';

import {
  Address,
  AddressAddressCategoryEnum,
  ContactInformation,
  ContactInformationContactTypeEnum,
  Stakeholder as CasedataStakeholder,
  StakeholderTypeEnum,
} from '@/data-contracts/case-data/data-contracts';
import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { logger } from '@/utils/logger';
import { isPersonNumber } from '@/utils/person-number';

/** The Casedata roles of NOT's: the customer applies, anyone else is a contact person, as in Draken's forward. */
const APPLICANT_ROLE = 'APPLICANT';
const CONTACT_PERSON_ROLE = 'CONTACT_PERSON';
const PRIMARY_ROLE = 'PRIMARY';

/** Stakeholder types whose externalId is a LegalEntity party id. */
const ORGANIZATION_ID_TYPES = new Set(['COMPANY', 'ENTERPRISE']);

const CONTACT_TYPES: Readonly<Record<string, ContactInformationContactTypeEnum>> = {
  EMAIL: ContactInformationContactTypeEnum.EMAIL,
  PHONE: ContactInformationContactTypeEnum.PHONE,
};

const partyIdOf = ({ externalId }: Stakeholder): string | undefined => (externalId && isUUID(externalId) ? externalId : undefined);

const contactInformation = (stakeholder: Stakeholder): ContactInformation[] =>
  (stakeholder.contactChannels ?? []).flatMap(({ type, value }) => {
    const contactType = type ? CONTACT_TYPES[type] : undefined;
    return contactType && value ? [{ contactType, value }] : [];
  });

const addresses = ({ address, zipCode, city, careOf }: Stakeholder): Address[] =>
  address
    ? [
        {
          addressCategory: AddressAddressCategoryEnum.POSTAL_ADDRESS,
          street: address,
          ...(zipCode && { postalCode: zipCode }),
          ...(city && { city }),
          ...(careOf && { careOf }),
        },
      ]
    : [];

/** `XXYYZZNNNN` → `XXYYZZ-NNNN`, as Draken's forward writes organization numbers to Casedata. */
const withDash = (organizationNumber: string): string => `${organizationNumber.slice(0, 6)}-${organizationNumber.slice(6)}`;

/**
 * The organization's number, looked up by party id as NOT never saves it. A sole trader's is the owner's personal number
 * and is left out: personal numbers are not saved on stakeholders. A failed lookup is logged and leaves it out too, so
 * the uppdrag still goes.
 */
const organizationNumberOf = async (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> => {
  try {
    const organizationNumber = await getOrganizationNumber(apiService, partyId, user);
    return organizationNumber && !isPersonNumber(organizationNumber) ? withDash(organizationNumber) : undefined;
  } catch (error) {
    logger.error(`The organization number of party ${partyId} could not be looked up, so the uppdrag goes without it`, error);
    return undefined;
  }
};

const toCasedataStakeholder = async (apiService: ApiService, stakeholder: Stakeholder, user: User): Promise<CasedataStakeholder> => {
  const partyId = partyIdOf(stakeholder);
  const common = {
    roles: [stakeholder.role === PRIMARY_ROLE ? APPLICANT_ROLE : CONTACT_PERSON_ROLE],
    addresses: addresses(stakeholder),
    contactInformation: contactInformation(stakeholder),
    // The party id; Casedata's readers look the person's number up by it.
    ...(partyId && { personId: partyId }),
  };
  if (ORGANIZATION_ID_TYPES.has(stakeholder.externalIdType ?? '')) {
    const organizationNumber = partyId ? await organizationNumberOf(apiService, partyId, user) : undefined;
    return {
      ...common,
      type: StakeholderTypeEnum.ORGANIZATION,
      ...(stakeholder.organizationName && { organizationName: stakeholder.organizationName }),
      ...(organizationNumber && { organizationNumber }),
    };
  }
  return {
    ...common,
    type: StakeholderTypeEnum.PERSON,
    ...(stakeholder.firstName && { firstName: stakeholder.firstName }),
    ...(stakeholder.lastName && { lastName: stakeholder.lastName }),
  };
};

/** NOT's stakeholders as Casedata stakeholders, organization numbers looked up. */
export const toCasedataStakeholders = (apiService: ApiService, stakeholders: Stakeholder[], user: User): Promise<CasedataStakeholder[]> =>
  Promise.all(stakeholders.map(stakeholder => toCasedataStakeholder(apiService, stakeholder, user)));
