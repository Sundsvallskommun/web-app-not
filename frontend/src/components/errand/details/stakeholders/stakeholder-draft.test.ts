import {
  mockAssociationName,
  mockCity,
  mockEmail,
  mockFirstName,
  mockLastName,
  mockOrganizationName,
  mockOrganizationNumber,
  mockPersonNumber,
  mockPersonNumberShort,
  mockPhoneNumber,
  mockPhoneNumberFormatted,
  mockSecondaryEmail,
  mockSecondaryFirstName,
  mockSoleTraderName,
} from '@utils/test/mock-data';
import { describe, expect, it } from 'vitest';

import { emptyDraft, fromDraft, organizationDraft, personDraft, toDraft } from './stakeholder-draft';
import { toStakeholderInput } from './stakeholder-input';

describe('stakeholder drafts', () => {
  it('makes a person found in Citizen, with the address of a protected identity left out', () => {
    const draft = personDraft(
      {
        partyId: 'person-id',
        givenname: mockFirstName,
        lastname: mockLastName,
        protectedIdentity: true,
        addresses: [],
      },
      mockPersonNumber
    );

    expect(fromDraft(draft, { role: 'PRIMARY' })).toMatchObject({
      role: 'PRIMARY',
      externalId: 'person-id',
      externalIdType: 'PRIVATE',
      firstName: mockFirstName,
      lastName: mockLastName,
      address: undefined,
    });
  });

  it('sends a sole trader found in LegalEntity by party id alone, never with the number it was found by', () => {
    const draft = organizationDraft({
      partyId: 'firm-id',
      name: mockSoleTraderName,
      organizationNumber: mockPersonNumberShort,
    });

    const saved = toStakeholderInput(fromDraft(draft, { role: 'PRIMARY' }));

    expect(saved).toMatchObject({
      externalId: 'firm-id',
      externalIdType: 'COMPANY',
      organizationName: mockSoleTraderName,
    });
    expect(JSON.stringify(saved)).not.toContain(mockPersonNumberShort);
  });

  it("never sends a person's or an organization's number", () => {
    const saved = toStakeholderInput({
      externalId: 'person-id',
      externalIdType: 'PRIVATE',
      personNumber: mockPersonNumber,
      organizationNumber: mockPersonNumberShort,
    });

    expect(saved).not.toHaveProperty('personNumber');
    expect(saved).not.toHaveProperty('organizationNumber');
  });

  it('makes one entered by hand with no party id or number, and EMAIL and PHONE channels without empty rows', () => {
    const draft = {
      ...emptyDraft('COMPANY'),
      organizationName: ` ${mockAssociationName} `,
      emails: [{ value: mockEmail }, { value: ' ' }],
      phoneNumbers: [{ value: mockPhoneNumberFormatted }],
    };

    expect(fromDraft(draft, { role: 'CONTACT' })).toMatchObject({
      externalId: undefined,
      externalIdType: 'COMPANY',
      organizationName: mockAssociationName,
      contactChannels: [
        { type: 'EMAIL', value: mockEmail },
        { type: 'PHONE', value: mockPhoneNumber },
      ],
    });
  });

  it('keeps the type of the stakeholder it edits, such as EMPLOYEE, and treats it as a person', () => {
    const employee = {
      role: 'CONTACT',
      externalId: 'employee-id',
      externalIdType: 'EMPLOYEE',
      firstName: mockSecondaryFirstName,
    };

    const draft = toDraft({ ...employee, personNumber: mockPersonNumber });

    expect(draft.number).toBe(mockPersonNumber);
    expect(fromDraft({ ...draft, city: mockCity }, employee)).toMatchObject({
      ...employee,
      city: mockCity,
      organizationName: undefined,
    });
  });

  it("reads contact channels saved in Draken's spelling", () => {
    const draft = toDraft({
      contactChannels: [
        { type: 'Email', value: 'info@example.com' },
        { type: 'Phone', value: '0701740605' },
      ],
    });

    expect(draft.emails).toEqual([{ value: 'info@example.com' }]);
    expect(draft.phoneNumbers).toEqual([{ value: '0701740605' }]);
  });

  it('treats an ENTERPRISE stakeholder as an organization, keeping its type', () => {
    const original = {
      role: 'PRIMARY',
      externalIdType: 'ENTERPRISE',
      organizationName: mockOrganizationName,
      organizationNumber: mockOrganizationNumber,
    };

    const draft = toDraft(original);
    expect(draft).toMatchObject({ externalIdType: 'ENTERPRISE', number: mockOrganizationNumber });

    expect(fromDraft(draft, original)).toMatchObject({
      externalIdType: 'ENTERPRISE',
      organizationName: mockOrganizationName,
    });
  });

  it('keeps what the draft does not cover, and the role, of the stakeholder it edits', () => {
    const original = {
      role: 'CONTACT',
      externalId: 'company-id',
      externalIdType: 'COMPANY',
      organizationName: mockOrganizationName,
      organizationNumber: mockOrganizationNumber,
      country: 'SVERIGE',
      parameters: [{ key: 'other', values: ['kept'] }],
      contactChannels: [{ type: 'EMAIL', value: mockEmail }],
    };

    const draft = toDraft(original);
    expect(draft).toMatchObject({ externalIdType: 'COMPANY', partyId: 'company-id', number: mockOrganizationNumber });

    const edited = fromDraft({ ...draft, emails: [{ value: mockSecondaryEmail }] }, original);
    expect(edited).toMatchObject({
      country: 'SVERIGE',
      organizationName: mockOrganizationName,
      contactChannels: [{ type: 'EMAIL', value: mockSecondaryEmail }],
      parameters: original.parameters,
    });
  });
});
