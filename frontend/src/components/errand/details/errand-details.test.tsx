import { EnrichedSupportErrand, SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { useErrandStore, useFeatureFlagStore, useMetadataStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockOrganizationName, mockSecondaryFirstName, mockSecondaryLastName, mockStreet } from '@utils/test/mock-data';
import { useWatch } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import ErrandDetails from './errand-details.component';

interface EditorProps {
  value: { markup: string };
  readOnly?: boolean;
  onChange: (event: { target: { value: { markup: string } } }) => void;
  onTextChange: (delta: unknown, previous: unknown, source: string) => void;
}

// Stands in for the Quill editor: typing is a change by the user, focusing makes it normalize its own markup.
vi.mock('next/dynamic', () => ({
  default: () => {
    const Editor = ({ value, readOnly, onChange, onTextChange }: EditorProps) => {
      const report = (markup: string, source: string) => {
        onChange({ target: { value: { markup } } });
        onTextChange(undefined, undefined, source);
      };
      return (
        <textarea
          value={value.markup}
          readOnly={readOnly}
          onFocus={() => {
            report('normalized', 'api');
          }}
          onChange={(event) => {
            report(event.target.value, 'user');
          }}
        />
      );
    };
    return Editor;
  },
}));

const label = (id: string, classification: string, labels: SupportMetadataLabel[] = []): SupportMetadataLabel => ({
  id,
  classification,
  resourceName: id,
  displayName: `Namn ${id}`,
  labels,
});

const errand: EnrichedSupportErrand = {
  description: '<p>Text</p>',
  labels: [
    { id: 'root', classification: 'ROOT' },
    { id: 'flat', classification: 'CATEGORY' },
  ],
  stakeholders: [
    {
      stakeholderKey: 'customer-key',
      role: 'PRIMARY',
      externalIdType: 'COMPANY',
      organizationName: mockOrganizationName,
      organizationNumber: 'orgnummer',
    },
    {
      stakeholderKey: 'contact-key',
      role: 'CONTACT',
      firstName: mockSecondaryFirstName,
      lastName: mockSecondaryLastName,
    },
  ],
};

const FormValues = () => <output>{JSON.stringify(useWatch<ErrandFormValues>())}</output>;
const formValues = () => JSON.parse(screen.getByRole('status').textContent) as ErrandFormValues;

const renderDetails = (props: { errand?: EnrichedSupportErrand; locked?: boolean } = {}) => {
  useErrandStore.getState().setErrand(props.errand ?? errand);
  return render(
    <ErrandForm errand={props.errand ?? errand}>
      <ErrandDetails
        errandId={props.errand?.id}

        locked={props.locked ?? false}
      />
      <FormValues />
    </ErrandForm>
  );
};

const description = () =>
  within(screen.getByRole('group', { name: 'supporterrand:details.description' })).getByRole('textbox');

describe('ErrandDetails', () => {
  beforeEach(() => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useMap: true });
    useMetadataStore.getState().setSupportMetadata({
      roles: [{ name: 'CONTACT', displayName: 'Kontaktperson' }],
      labels: { labelStructure: [label('flat', 'CATEGORY'), label('deep', 'CATEGORY', [label('type', 'TYPE')])] },
    });
  });

  it('lists primary stakeholders as owners and the rest, with their role, as other parties', () => {
    renderDetails();
    const owners = screen.getByRole('list', { name: 'supporterrand:details.owners' });
    expect(owners).toHaveTextContent(`${mockOrganizationName}orgnummer`);
    expect(owners).not.toHaveTextContent(mockSecondaryLastName);
    const others = screen.getByRole('list', { name: 'supporterrand:details.other_parties' });
    expect(others).toHaveTextContent(`${mockSecondaryFirstName} ${mockSecondaryLastName}Kontaktperson`);
  });

  it('says so when there are no stakeholders', () => {
    renderDetails({ errand: {} });
    expect(screen.getByText('supporterrand:details.no_owners')).toBeInTheDocument();
    expect(screen.getByText('supporterrand:details.no_other_parties')).toBeInTheDocument();
  });

  it('asks for a subtype only when the picked type has any, and keeps the ROOT label', () => {
    renderDetails();
    expect(screen.getByLabelText('supporterrand:details.errand_type')).toHaveValue('Namn flat');
    expect(screen.queryByLabelText('supporterrand:details.sub_type')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Namn deep'));

    expect(screen.getByLabelText('supporterrand:details.sub_type')).toBeInTheDocument();
    expect(formValues().labels.map(({ id }) => id)).toEqual(['root', 'deep']);
  });

  it('puts what the user writes in the form, but not what the editor normalizes', () => {
    renderDetails();
    fireEvent.focus(description());
    expect(formValues().description).toBe('<p>Text</p>');
    fireEvent.change(description(), { target: { value: '<p>Ny</p>' } });
    expect(formValues().description).toBe('<p>Ny</p>');
  });

  it('cannot be changed when locked', () => {
    renderDetails({ locked: true });
    expect(screen.getByLabelText('supporterrand:details.errand_type')).toBeDisabled();
    expect(description()).toHaveAttribute('readonly');
  });

  it('starts open, and shows a summary while collapsed', () => {
    renderDetails();
    const button = screen.getByRole('button', { name: 'supporterrand:details.title' });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('term')).not.toBeInTheDocument();

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('definition').map(({ textContent }) => textContent)).toEqual([
      mockOrganizationName,
      `${mockSecondaryFirstName} ${mockSecondaryLastName}`,
      'supporterrand:details.no_place',
    ]);

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
  });

  it('shows what is known about each place of the errand', () => {
    renderDetails({
      errand: {
        ...errand,
        places: [
          { propertyDesignation: 'FASTIGHET 1', street: mockStreet, districtName: 'DISTRIKT' },
          { propertyDesignation: 'FASTIGHET 2' },
          { lat: 1, lon: 2 },
          { propertyDesignation: 'FASTIGHET 3', lat: 1, lon: 2 },
        ],
      },
      locked: true,
    });

    const places = within(screen.getByRole('list', { name: 'supporterrand:details.place' }));
    // The text of each place, without its menu.
    expect(places.getAllByRole('listitem').map((item) => item.firstElementChild?.textContent)).toEqual([
      `${mockStreet}supporterrand:details.propertysupporterrand:details.district`,
      'supporterrand:details.property',
      'WGS 84 1,000000° N, 2,000000° E',
      'supporterrand:details.propertyWGS 84 1,000000° N, 2,000000° E',
    ]);
  });

  it('counts the places in the summary', () => {
    renderDetails({ errand: { ...errand, places: [{ street: mockStreet }, { propertyDesignation: 'FASTIGHET 2' }] } });
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.title' }));
    expect(screen.getByText(`${mockStreet} + 1`)).toBeInTheDocument();
  });

  it('has no place for a new errand', () => {
    renderDetails({ errand: {} });
    expect(screen.getByText('supporterrand:details.no_place')).toBeInTheDocument();
  });

  it('offers a menu for every stakeholder and place', async () => {
    renderDetails({
      errand: { ...errand, id: 'errand-id', places: [{ street: mockStreet, propertyDesignation: 'FASTIGHET 1' }] },
    });

    await waitFor(() => {
      const choices = screen.getAllByRole('menu', { hidden: true }).map((menu) =>
        within(menu)
          .getAllByRole('menuitem', { hidden: true })
          .map(({ textContent }) => textContent)
      );
      expect(choices).toEqual([
        ['supporterrand:details.edit', 'supporterrand:details.remove'],
        ['supporterrand:details.edit', 'supporterrand:details.remove'],
        ['supporterrand:details.show_map', 'supporterrand:details.remove_place'],
      ]);
    });
  });

  it('closes the menu when a choice is picked', () => {
    renderDetails({ errand: { ...errand, id: 'errand-id' } });
    const owners = within(screen.getByRole('list', { name: 'supporterrand:details.owners' }));
    const button = owners.getByRole('button', { name: 'supporterrand:details.more_choices' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(owners.getByRole('menuitem', { name: 'supporterrand:details.remove' }));
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('offers no menus when locked', () => {
    renderDetails({ errand: { ...errand, id: 'errand-id', places: [{ street: mockStreet }] }, locked: true });
    expect(screen.getByText(mockStreet)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:details.more_choices' })).not.toBeInTheDocument();
  });

  const addButtons = () =>
    screen.queryAllByRole('button', { name: /\.add_/ }).map((button) => button.getAttribute('aria-label'));

  it('offers to add stakeholders and places', () => {
    renderDetails({ errand: { ...errand, id: 'errand-id' } });
    expect(addButtons()).toEqual([
      'supporterrand:stakeholder.add_owner',
      'supporterrand:stakeholder.add_party',
      'supporterrand:details.add_place',
    ]);
  });

  it('offers to add stakeholders and places only once a new errand is registered', () => {
    renderDetails({ errand: {} });
    expect(addButtons()).toEqual([]);
  });

  it('offers to add nothing when locked', () => {
    renderDetails({ errand: {}, locked: true });
    expect(addButtons()).toEqual([]);
  });
});
