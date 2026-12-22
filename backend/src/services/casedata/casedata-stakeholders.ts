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
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import { savedOrganizationNumber } from '@/services/supportmanagement/organization-number-parameters';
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
    const contactType = type ? CONTACT_TYPES[type.toUpperCase()] : undefined;
    return contactType && value ? [{ contactType, value }] : [];
  });

/** The postal address with the parts that are filled in; one entered by hand may lack the street. */
const addresses = ({ address, zipCode, city, careOf }: Stakeholder): Address[] =>
  [address, zipCode, city, careOf].some(Boolean)
    ? [
        {
          addressCategory: AddressAddressCategoryEnum.POSTAL_ADDRESS,
          ...(address && { street: address }),
          ...(zipCode && { postalCode: zipCode }),
          ...(city && { city }),
          ...(careOf && { careOf }),
        },
      ]
    : [];

/** `XXYYZZNNNN` → `XXYYZZ-NNNN`, as Draken's forward writes organization numbers to Casedata. */
const withDash = (organizationNumber: string): string => `${organizationNumber.slice(0, 6)}-${organizationNumber.slice(6)}`;

const TEN_DIGITS = /^\d{10}$/;

/**
 * An organization number in the form Casedata is given, left out when it is not ten digits or is a sole trader's: the
 * owner's personal number, which is never put on a stakeholder.
 */
const asCasedataOrganizationNumber = (organizationNumber: string | undefined): string | undefined => {
  const digits = organizationNumber?.replace('-', '');
  return digits && TEN_DIGITS.test(digits) && !isPersonNumber(digits) ? withDash(digits) : undefined;
};

/** An organization by type, or one entered by hand or saved before NOT kept the type: by its name or number. */
const isOrganization = (stakeholder: Stakeholder): boolean =>
  ORGANIZATION_ID_TYPES.has(stakeholder.externalIdType ?? '') ||
  Boolean(stakeholder.organizationName) ||
  Boolean(savedOrganizationNumber(stakeholder));

/**
 * The organization's number, looked up by party id as NOT never saves it. A sole trader's is the owner's personal number:
 * the lookup is audited as one, and it is left out. A failed lookup is logged and leaves it out too, so the uppdrag
 * still goes.
 */
const lookedUpOrganizationNumber = async (apiService: ApiService, partyId: string, user: User): Promise<string | undefined> => {
  try {
    const organizationNumber = await getOrganizationNumber(apiService, partyId, user);
    if (organizationNumber && isPersonNumber(organizationNumber)) {
      auditPersonLookup(user, 'found', partyId);
    }
    return asCasedataOrganizationNumber(organizationNumber);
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
  if (isOrganization(stakeholder)) {
    const organizationNumber = partyId
      ? await lookedUpOrganizationNumber(apiService, partyId, user)
      : asCasedataOrganizationNumber(savedOrganizationNumber(stakeholder));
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
