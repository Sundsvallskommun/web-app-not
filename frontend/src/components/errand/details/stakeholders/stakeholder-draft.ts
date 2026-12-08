import {
  EnrichedSupportStakeholder,
  LegalEntityProfile,
  PersonSearchResult,
} from '@data-contracts/backend/data-contracts';

export const PRIVATE = 'PRIVATE';
export const COMPANY = 'COMPANY';
/** The organization types, as the BFF's ORGANIZATION_ID_TYPES (organization-number-parameters.ts) has them. */
const ORGANIZATION_TYPES = new Set([COMPANY, 'ENTERPRISE']);

/** The types a stakeholder can be searched or entered as. One being edited keeps its own, such as EMPLOYEE. */
export type SearchType = typeof PRIVATE | typeof COMPANY;

/** What the stakeholder modal edits. */
export interface StakeholderDraft {
  /** As the stakeholder has it: any type but COMPANY and ENTERPRISE is a person. */
  externalIdType?: string;
  /** The party id of a stakeholder found by its number; left out for one entered by hand. */
  partyId?: string;
  /** The number it was found by, shown but never saved as a personal number. */
  number?: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  careOf: string;
  address: string;
  zipCode: string;
  city: string;
  emails: { value: string }[];
  phoneNumbers: { value: string }[];
}

const EMAIL = 'EMAIL';
const PHONE = 'PHONE';

export const isCompany = ({ externalIdType }: Pick<StakeholderDraft, 'externalIdType'>): boolean =>
  !!externalIdType && ORGANIZATION_TYPES.has(externalIdType);

export const emptyDraft = (externalIdType: SearchType): StakeholderDraft => ({
  externalIdType,
  firstName: '',
  lastName: '',
  organizationName: '',
  careOf: '',
  address: '',
  zipCode: '',
  city: '',
  emails: [],
  phoneNumbers: [],
});

const valuesOf = (stakeholder: EnrichedSupportStakeholder, type: string) =>
  (stakeholder.contactChannels ?? [])
    .filter((channel) => channel.type === type && channel.value)
    .map(({ value }) => ({ value: value ?? '' }));

export const toDraft = (stakeholder: EnrichedSupportStakeholder): StakeholderDraft => ({
  externalIdType: stakeholder.externalIdType,
  partyId: stakeholder.externalId,
  number: (isCompany(stakeholder) ? stakeholder.organizationNumber : stakeholder.personNumber) ?? undefined,
  firstName: stakeholder.firstName ?? '',
  lastName: stakeholder.lastName ?? '',
  organizationName: stakeholder.organizationName ?? '',
  careOf: stakeholder.careOf ?? '',
  address: stakeholder.address ?? '',
  zipCode: stakeholder.zipCode ?? '',
  city: stakeholder.city ?? '',
  emails: valuesOf(stakeholder, EMAIL),
  phoneNumbers: valuesOf(stakeholder, PHONE),
});

/** A person found in Citizen. One with a protected identity comes without an address. */
export const personDraft = (person: PersonSearchResult, personNumber: string): StakeholderDraft => {
  const [address] = person.addresses;
  return {
    ...emptyDraft(PRIVATE),
    partyId: person.partyId,
    number: personNumber,
    firstName: person.givenname ?? '',
    lastName: person.lastname ?? '',
    careOf: address?.co ?? '',
    address: address?.address ?? '',
    zipCode: address?.postalCode ?? '',
    city: address?.city ?? '',
  };
};

/** A company, or a sole trader, found in LegalEntity. */
export const organizationDraft = (organization: LegalEntityProfile): StakeholderDraft => ({
  ...emptyDraft(COMPANY),
  partyId: organization.partyId,
  number: organization.organizationNumber,
  organizationName: organization.name ?? '',
  address: organization.postAddress?.address1 ?? '',
  zipCode: organization.postAddress?.postalCode ?? '',
  city: organization.postAddress?.city ?? '',
});

const present = (value: string): string | undefined => value.trim() || undefined;

const normalizePhoneNumber = (value: string): string => value.replace(/[\s-]/g, '');

/**
 * The stakeholder the draft describes, on top of the one it edits, or of `{ role }` for a new one. What the draft does
 * not cover, such as the role and the parameters, is kept from it. An organization keeps the number it was found or
 * read with, which tells the BFF a sole trader from a company when it is saved.
 */
export const fromDraft = (draft: StakeholderDraft, base: EnrichedSupportStakeholder): EnrichedSupportStakeholder => {
  const person = !isCompany(draft);
  return {
    ...base,
    externalId: draft.partyId,
    externalIdType: draft.externalIdType,
    firstName: person ? present(draft.firstName) : undefined,
    lastName: person ? present(draft.lastName) : undefined,
    organizationName: person ? undefined : present(draft.organizationName),
    organizationNumber: person ? undefined : draft.number,
    careOf: present(draft.careOf),
    address: present(draft.address),
    zipCode: present(draft.zipCode),
    city: present(draft.city),
    contactChannels: [
      ...draft.emails.map(({ value }) => ({ type: EMAIL, value: value.trim() })),
      ...draft.phoneNumbers.map(({ value }) => ({ type: PHONE, value: normalizePhoneNumber(value) })),
    ].filter(({ value }) => value),
  };
};
