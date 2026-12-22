import { EnrichedSupportStakeholder, UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { searchPerson } from '@services/citizen/citizen-service';
import { searchOrganization } from '@services/legalentity/legal-entity-service';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useErrandStore } from '@stores/index';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  mockAssociationName,
  mockCity,
  mockEmail,
  mockFirstName,
  mockLastName,
  mockOrganizationName,
  mockPersonNumber,
  mockPersonNumberDashed,
  mockPersonNumberShort,
  mockSecondaryStreet,
  mockSoleTraderName,
  mockStreet,
  mockTertiaryStreet,
  mockZipCode,
} from '@utils/test/mock-data';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isPrimary } from './stakeholder-helpers';
import StakeholderSection from './stakeholder-section.component';

vi.mock('@services/citizen/citizen-service', () => ({ searchPerson: vi.fn() }));
vi.mock('@services/legalentity/legal-entity-service', () => ({ searchOrganization: vi.fn() }));
vi.mock('@services/supportmanagement/support-errand-service', () => ({ updateSupportErrand: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

const mockedSearchPerson = vi.mocked(searchPerson);
const mockedSearchOrganization = vi.mocked(searchOrganization);
const mockedUpdate = vi.mocked(updateSupportErrand);

const ERRAND = { id: 'errand-id', version: 1, status: 'ONGOING' };

const owner: EnrichedSupportStakeholder = {
  stakeholderKey: 'owner-key',
  role: 'PRIMARY',
  externalId: 'person-id',
  externalIdType: 'PRIVATE',
  firstName: mockFirstName,
  lastName: mockLastName,
  address: mockStreet,
  personNumber: mockPersonNumber,
};

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });

/** Saves as SupportManagement does: the whole list is replaced, and comes back in an order of its own, each with its key. */
const saveReordered = (_id: string, version: number, changes: UpdateSupportErrandDto) =>
  Promise.resolve({
    ...ERRAND,
    version: version + 1,
    stakeholders: [...(changes.stakeholders ?? [])]
      .reverse()
      .map((stakeholder) => ({ ...stakeholder, stakeholderKey: JSON.stringify(stakeholder) })),
  });

/** The owners' section, showing the stakeholders the errand holds. */
const Owners = () => {
  const stakeholders = useErrandStore((store) => store.errand?.stakeholders) ?? [];
  return (
    <StakeholderSection
      title="Ärendeägare"
      emptyText="Ingen ärendeägare"
      role="PRIMARY"
      addLabel="Lägg till ärendeägare"
      stakeholders={stakeholders.filter(isPrimary)}
      locked={false}
    />
  );
};

const renderOwners = (stakeholders: EnrichedSupportStakeholder[] = []) => {
  useErrandStore.getState().setErrand({ ...ERRAND, stakeholders });
  return render(<Owners />);
};

/** The stakeholders sent in the last save. */
const saved = () => mockedUpdate.mock.lastCall?.[2].stakeholders;

const ADD_OWNER = 'Lägg till ärendeägare';

/** The open dialog with this title, by default the one for adding an owner. */
const dialog = (name = ADD_OWNER) => within(screen.getByRole('dialog', { name }));

/** A field of the dialog by its accessible name, which leaves out the asterisk of a required one. */
const field = (name: string, title?: string) =>
  dialog(title).getByRole('textbox', { name: `supporterrand:stakeholder.${name}` });

const search = (number: string) => {
  fireEvent.change(dialog().getByLabelText(/stakeholder\.number_/), { target: { value: number } });
  fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.search' }));
};

describe('StakeholderSection', () => {
  beforeEach(() => {
    mockedSearchPerson.mockReset();
    mockedSearchOrganization.mockReset();
    mockedUpdate.mockReset().mockImplementation(saveReordered);
    toast.mockReset();
  });

  it('adds a person found by personal number in its role, with name and number locked', async () => {
    mockedSearchPerson.mockResolvedValue({
      partyId: 'person-id',
      givenname: mockFirstName,
      lastname: mockLastName,
      protectedIdentity: false,
      addresses: [{ address: mockStreet, postalCode: mockZipCode, city: mockCity }],
    });
    renderOwners();

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    search(mockPersonNumberDashed);

    const firstName = await dialog().findByRole('textbox', { name: 'supporterrand:stakeholder.first_name' });
    expect(mockedSearchPerson).toHaveBeenCalledWith(mockPersonNumber);
    expect(firstName).toHaveValue(mockFirstName);
    expect(firstName).toHaveAttribute('readonly');
    expect(field('address')).not.toHaveAttribute('readonly');

    fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.add' }));

    await waitFor(() => {
      expect(saved()).toEqual([
        expect.objectContaining({
          role: 'PRIMARY',
          externalId: 'person-id',
          externalIdType: 'PRIVATE',
          firstName: mockFirstName,
          city: mockCity,
        }),
      ]);
    });
    expect(mockedUpdate).toHaveBeenCalledWith('errand-id', 1, expect.anything());
    expect(JSON.stringify(saved())).not.toContain(mockPersonNumber);
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: ADD_OWNER })).not.toBeInTheDocument();
    });
  });

  it.each([
    [404, 'supporterrand:stakeholder.not_found'],
    [400, 'supporterrand:stakeholder.invalid_number_PRIVATE'],
    [500, 'supporterrand:stakeholder.search_failed'],
  ])('cannot add one whose search answers %i', async (status, message) => {
    mockedSearchPerson.mockRejectedValue(httpError(status));
    renderOwners();

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    search(mockPersonNumber);

    expect(await dialog().findByText(message)).toBeInTheDocument();
    expect(dialog().queryByRole('button', { name: 'supporterrand:stakeholder.add' })).not.toBeInTheDocument();
  });

  it('cannot add a person the errand already holds, even in another role', async () => {
    mockedSearchPerson.mockResolvedValue({
      partyId: 'person-id',
      givenname: mockFirstName,
      lastname: mockLastName,
      protectedIdentity: false,
      addresses: [],
    });
    renderOwners([{ ...owner, role: 'CONTACT' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    search(mockPersonNumber);

    expect(await dialog().findByText('supporterrand:stakeholder.already_added_PRIVATE')).toBeInTheDocument();
    expect(dialog().queryByRole('button', { name: 'supporterrand:stakeholder.add' })).not.toBeInTheDocument();
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it('cannot add a company the errand already holds', async () => {
    mockedSearchOrganization.mockResolvedValue({
      partyId: 'firm-id',
      name: mockSoleTraderName,
      organizationNumber: mockPersonNumberShort,
    });
    renderOwners([{ stakeholderKey: 'firm-key', role: 'PRIMARY', externalId: 'firm-id', externalIdType: 'COMPANY' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    fireEvent.click(dialog().getByRole('radio', { name: 'supporterrand:stakeholder.COMPANY' }));
    search(mockPersonNumber);

    expect(await dialog().findByText('supporterrand:stakeholder.already_added_COMPANY')).toBeInTheDocument();
    expect(dialog().queryByRole('button', { name: 'supporterrand:stakeholder.add' })).not.toBeInTheDocument();
  });

  it('searches a company in LegalEntity, accepting a sole trader by personal number typed with a space', async () => {
    mockedSearchOrganization.mockResolvedValue({
      partyId: 'firm-id',
      name: mockSoleTraderName,
      organizationNumber: mockPersonNumberShort,
    });
    renderOwners();

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    fireEvent.click(dialog().getByRole('radio', { name: 'supporterrand:stakeholder.COMPANY' }));
    search(`${mockPersonNumber.slice(0, 8)} ${mockPersonNumber.slice(8)}`);

    expect(await dialog().findByRole('textbox', { name: 'supporterrand:stakeholder.organization_name' })).toHaveValue(
      mockSoleTraderName
    );
    expect(mockedSearchOrganization).toHaveBeenCalledWith(mockPersonNumber);
  });

  it('adds one entered by hand, without number or party id, once it has a name', async () => {
    renderOwners();

    fireEvent.click(screen.getByRole('button', { name: 'Lägg till ärendeägare' }));
    fireEvent.click(dialog().getByRole('radio', { name: 'supporterrand:stakeholder.COMPANY' }));
    fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.manual' }));
    expect(dialog().queryByLabelText('supporterrand:stakeholder.number_COMPANY')).not.toBeInTheDocument();

    fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.add' }));
    expect(await dialog().findByText('supporterrand:stakeholder.required')).toBeInTheDocument();

    fireEvent.change(field('organization_name'), { target: { value: mockAssociationName } });
    fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.add_email' }));
    fireEvent.change(field('emails 1'), {
      target: { value: ` ${mockEmail} ` },
    });
    fireEvent.click(dialog().getByRole('button', { name: 'supporterrand:stakeholder.add' }));

    await waitFor(() => {
      expect(saved()).toEqual([
        expect.objectContaining({
          role: 'PRIMARY',
          externalIdType: 'COMPANY',
          organizationName: mockAssociationName,
          contactChannels: [{ type: 'EMAIL', value: mockEmail }],
        }),
      ]);
    });
    expect(saved()?.[0]?.externalId).toBeUndefined();
  });

  it('edits a found stakeholder: the address can change, the name and number cannot', async () => {
    renderOwners([owner]);

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.edit' }));

    const edit = 'supporterrand:stakeholder.edit';
    expect(field('number_PRIVATE', edit)).toHaveValue(mockPersonNumber);
    expect(field('last_name', edit)).toHaveAttribute('readonly');
    fireEvent.change(field('address', edit), { target: { value: mockSecondaryStreet } });
    fireEvent.click(dialog(edit).getByRole('button', { name: 'common:save' }));

    const { personNumber: _shown, stakeholderKey: _readOnly, ...savedOwner } = owner;
    await waitFor(() => {
      expect(saved()).toEqual([expect.objectContaining({ ...savedOwner, address: mockSecondaryStreet })]);
      expect(saved()?.[0]).not.toHaveProperty('stakeholderKey');
    });
  });

  it('removes a stakeholder only once the handler confirms', async () => {
    renderOwners([owner]);

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.remove' }));
    const remove = 'supporterrand:stakeholder.remove_title';
    fireEvent.click(dialog(remove).getByRole('button', { name: 'common:cancel' }));
    expect(mockedUpdate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.remove' }));
    fireEvent.click(dialog(remove).getByRole('button', { name: 'supporterrand:stakeholder.remove' }));

    expect(await screen.findByText('Ingen ärendeägare')).toBeInTheDocument();
    expect(saved()).toEqual([]);
  });

  it('changes the stakeholder picked, however SupportManagement orders the list it returns', async () => {
    const other = {
      stakeholderKey: 'other-key',
      role: 'PRIMARY',
      externalIdType: 'COMPANY',
      organizationName: mockOrganizationName,
    };
    renderOwners([owner, other]);
    // Edits the first stakeholder listed: after a save the errand lists them in the order SupportManagement returned.
    const editFirstAddress = async (address: string) => {
      const [first] = screen.getAllByRole('listitem');
      if (!first) throw new Error('No stakeholder listed');
      fireEvent.click(within(first).getByRole('button', { name: 'supporterrand:details.more_choices' }));
      fireEvent.click(within(first).getByRole('menuitem', { name: 'supporterrand:details.edit' }));
      const edit = 'supporterrand:stakeholder.edit';
      fireEvent.change(field('address', edit), { target: { value: address } });
      fireEvent.click(dialog(edit).getByRole('button', { name: 'common:save' }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: edit })).not.toBeInTheDocument();
      });
    };

    await editFirstAddress(mockSecondaryStreet);
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(mockOrganizationName);
    await editFirstAddress(mockTertiaryStreet);

    expect(mockedUpdate).toHaveBeenCalledTimes(2);
    expect(saved()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ firstName: mockFirstName, address: mockSecondaryStreet }),
        expect.objectContaining({ organizationName: mockOrganizationName, address: mockTertiaryStreet }),
      ])
    );
  });

  it('saves an edit although the errand was read again while the dialog was open', async () => {
    renderOwners([owner]);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.edit' }));

    // As when an autosave of another field finishes: the same stakeholders, as new objects, in a newer version.
    act(() => {
      useErrandStore.getState().setErrand({ ...ERRAND, version: 2, stakeholders: [{ ...owner }] });
    });
    const edit = 'supporterrand:stakeholder.edit';
    fireEvent.change(field('address', edit), { target: { value: mockSecondaryStreet } });
    fireEvent.click(dialog(edit).getByRole('button', { name: 'common:save' }));

    await waitFor(() => {
      expect(saved()).toEqual([expect.objectContaining({ firstName: mockFirstName, address: mockSecondaryStreet })]);
    });
    expect(mockedUpdate).toHaveBeenCalledWith('errand-id', 2, expect.anything());
  });

  it('leaves a stakeholder that changed while the dialog was open alone, and says so', async () => {
    renderOwners([owner]);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.remove' }));

    act(() => {
      useErrandStore
        .getState()
        .setErrand({ ...ERRAND, version: 2, stakeholders: [{ ...owner, address: mockSecondaryStreet }] });
    });
    const remove = 'supporterrand:stakeholder.remove_title';
    fireEvent.click(dialog(remove).getByRole('button', { name: 'supporterrand:stakeholder.remove' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: remove })).not.toBeInTheDocument();
    });
    expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:stakeholder.changed_meanwhile' });
    expect(mockedUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(`${mockFirstName} ${mockLastName}`)).toBeInTheDocument();
  });

  it('keeps the dialog open, with the change, when the save fails', async () => {
    mockedUpdate.mockRejectedValue(httpError(500));
    renderOwners([owner]);

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.remove' }));
    fireEvent.click(
      dialog('supporterrand:stakeholder.remove_title').getByRole('button', { name: 'supporterrand:stakeholder.remove' })
    );

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:save_errand.failed' });
    });
    expect(screen.getByRole('dialog', { name: 'supporterrand:stakeholder.remove_title' })).toBeInTheDocument();
    expect(screen.getByText(`${mockFirstName} ${mockLastName}`)).toBeInTheDocument();
  });
});
