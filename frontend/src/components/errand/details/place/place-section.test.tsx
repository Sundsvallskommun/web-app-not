import type { MapLocation, PropertyRow } from '@components/property-map';
import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { searchPropertiesByDesignation } from '@services/estateinfo/property-service';
import { saveSupportPlaces } from '@services/supportmanagement/support-place-service';
import { useErrandStore, useFeatureFlagStore } from '@stores/index';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  mockDistrictName,
  mockFullPropertyDesignation,
  mockLatitude,
  mockLongitude,
  mockPropertyDesignation,
  mockSecondaryPropertyDesignation,
  mockStreet,
} from '@utils/test/mock-data';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PlaceSection from './place-section.component';

vi.mock('@services/estateinfo/property-service', () => ({ searchPropertiesByDesignation: vi.fn() }));
vi.mock('@services/supportmanagement/support-place-service', () => ({ saveSupportPlaces: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));

// The point picked on the map, more precise than "Vald plats" shows it and a place keeps it.
const POINT: MapLocation = { xy: [0, 0], lat: mockLatitude + 0.0000004, lon: mockLongitude - 0.0000004 };

const row = (designation: string): PropertyRow => ({
  id: designation,
  designation,
  fullDesignation: `SUNDSVALL ${designation}`,
  tract: '',
  areaSquareMeters: null,
  reportUrl: null,
});
const ROWS = [row(mockPropertyDesignation), row(mockSecondaryPropertyDesignation)];

// Origo cannot run here: the map is a list of the properties "selected" in it, each with its add button, and buttons
// adding the picked point, on its own or in the first property. A place shown on the map is a line naming it. The rest
// of the module is the real one.
vi.mock('@components/property-map', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@components/property-map')>()),
  PlaceMap: ({ place }: { place: SupportPlace }) => <p>{`map of ${place.propertyDesignation ?? 'a point'}`}</p>,
  PropertyMap: ({
    onAdd,
    isAdded,
    onAddLocation,
    isLocationAdded,
  }: {
    onAdd: (row: PropertyRow) => Promise<void>;
    isAdded: (row: PropertyRow) => boolean;
    onAddLocation: (location: MapLocation, property: PropertyRow | null) => Promise<void>;
    isLocationAdded: (location: MapLocation) => boolean;
  }) => (
    <ul aria-label="map">
      <li>
        {isLocationAdded(POINT) ?
          'point added'
        : <>
            <button type="button" onClick={() => void onAddLocation(POINT, null)}>
              add point
            </button>
            <button type="button" onClick={() => void onAddLocation(POINT, ROWS[0] ?? null)}>
              add point in property
            </button>
          </>
        }
      </li>
      {ROWS.map((property) => (
        <li key={property.id}>
          {isAdded(property) ?
            `${property.designation} added`
          : <button type="button" onClick={() => void onAdd(property)}>
              {`add ${property.designation}`}
            </button>
          }
        </li>
      ))}
    </ul>
  ),
}));

const mockedSearch = vi.mocked(searchPropertiesByDesignation);
const mockedSave = vi.mocked(saveSupportPlaces);

const ERRAND = { id: 'errand-id', version: 1, status: 'ONGOING' };

/** Saves as the BFF does: the errand comes back with the places sent and the next version. */
const saveAsSent = (_id: string, version: number, places: SupportPlace[]) =>
  Promise.resolve({ ...ERRAND, version: version + 1, places });

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });

/** The section, showing the places the errand holds. */
const Places = () => {
  const places = useErrandStore((store) => store.errand?.places) ?? [];
  return <PlaceSection places={places} locked={false} />;
};

const renderPlaces = (places: SupportPlace[] = []) => {
  useErrandStore.getState().setErrand({ ...ERRAND, places });
  return render(<Places />);
};

const openMap = () => {
  fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.add_place' }));
  return within(screen.getByRole('list', { name: 'map' }));
};

const heldPlaces = () => useErrandStore.getState().errand?.places;

/** The choices in the one place's menu. */
const menuChoices = () =>
  within(screen.getByRole('menu', { hidden: true }))
    .getAllByRole('menuitem', { hidden: true })
    .map(({ textContent }) => textContent);

const first = <Item,>(items: Item[]): Item => {
  const [item] = items;
  if (item === undefined) throw new Error('Nothing found');
  return item;
};

describe('PlaceSection', () => {
  beforeEach(() => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useMap: true });
    mockedSearch.mockReset().mockResolvedValue([]);
    mockedSave.mockReset().mockImplementation(saveAsSent);
    toast.mockReset();
    useErrandStore.setState({ stale: false });
  });

  it('adds a property with the district the property search finds, but neither its street nor a point', async () => {
    mockedSearch.mockResolvedValue([
      { designation: `${mockFullPropertyDesignation}0`, address: 'Fel', districtname: 'Fel' },
      { designation: mockFullPropertyDesignation, address: mockStreet, districtname: mockDistrictName },
    ]);
    renderPlaces();
    const map = openMap();

    fireEvent.click(map.getByRole('button', { name: `add ${mockPropertyDesignation}` }));

    expect(await map.findByText(`${mockPropertyDesignation} added`)).toBeInTheDocument();
    expect(mockedSearch).toHaveBeenCalledWith(mockPropertyDesignation);
    const place = { propertyDesignation: mockFullPropertyDesignation, districtName: mockDistrictName };
    expect(mockedSave).toHaveBeenCalledWith('errand-id', 1, [place]);
    expect(heldPlaces()).toEqual([place]);
  });

  it('adds the property without a district when the search finds nothing or fails', async () => {
    mockedSearch.mockRejectedValue(new Error('down'));
    renderPlaces();

    fireEvent.click(openMap().getByRole('button', { name: `add ${mockPropertyDesignation}` }));

    await waitFor(() => {
      expect(heldPlaces()).toEqual([{ propertyDesignation: mockFullPropertyDesignation }]);
    });
  });

  it('adds a picked point on its own, rounded as it is shown', async () => {
    renderPlaces();
    const map = openMap();

    fireEvent.click(map.getByRole('button', { name: 'add point' }));

    expect(await map.findByText('point added')).toBeInTheDocument();
    expect(heldPlaces()).toEqual([{ lat: mockLatitude, lon: mockLongitude }]);
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it('adds a picked point with the property it lies in', async () => {
    mockedSearch.mockResolvedValue([
      { designation: mockFullPropertyDesignation, address: mockStreet, districtname: mockDistrictName },
    ]);
    renderPlaces();

    fireEvent.click(openMap().getByRole('button', { name: 'add point in property' }));

    await waitFor(() => {
      expect(heldPlaces()).toEqual([
        {
          propertyDesignation: mockFullPropertyDesignation,
          districtName: mockDistrictName,
          lat: mockLatitude,
          lon: mockLongitude,
        },
      ]);
    });
  });

  it('keeps every property added in a row, each saved on the version the one before left', async () => {
    renderPlaces();
    const map = openMap();

    fireEvent.click(map.getByRole('button', { name: `add ${mockPropertyDesignation}` }));
    fireEvent.click(map.getByRole('button', { name: `add ${mockSecondaryPropertyDesignation}` }));

    await waitFor(() => {
      expect(heldPlaces()).toHaveLength(2);
    });
    expect(mockedSave.mock.lastCall?.[1]).toBe(2);
    expect(mockedSave.mock.lastCall?.[2].map(({ propertyDesignation }) => propertyDesignation)).toEqual([
      mockFullPropertyDesignation,
      `SUNDSVALL ${mockSecondaryPropertyDesignation}`,
    ]);
  });

  it('shows a property the errand has as added, also when saved without the municipality', () => {
    renderPlaces([{ propertyDesignation: mockPropertyDesignation }]);
    const map = openMap();

    expect(map.getByText(`${mockPropertyDesignation} added`)).toBeInTheDocument();
    expect(map.getByRole('button', { name: `add ${mockSecondaryPropertyDesignation}` })).toBeInTheDocument();
  });

  it('removes a place once the handler confirms', async () => {
    const kept = { street: mockStreet };
    renderPlaces([{ propertyDesignation: mockFullPropertyDesignation }, kept]);

    fireEvent.click(first(screen.getAllByRole('button', { name: 'supporterrand:details.more_choices' })));
    fireEvent.click(first(screen.getAllByRole('menuitem', { name: 'supporterrand:details.remove_place' })));
    const dialog = within(screen.getByRole('dialog', { name: 'supporterrand:place.remove_title' }));
    fireEvent.click(dialog.getByRole('button', { name: 'supporterrand:place.remove' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'supporterrand:place.remove_title' })).not.toBeInTheDocument();
    });
    expect(mockedSave).toHaveBeenCalledWith('errand-id', 1, [kept]);
  });

  it('leaves a place that has changed since it was shown, and says so', async () => {
    renderPlaces([{ propertyDesignation: mockFullPropertyDesignation }]);
    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:details.more_choices' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.remove_place' }));
    // Someone else changes it before the handler confirms.
    useErrandStore.getState().setErrand({ ...ERRAND, version: 2, places: [{ propertyDesignation: 'ANNAN 1' }] });

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:place.remove' }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith({ status: 'error', message: 'supporterrand:place.changed_meanwhile' });
    });
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it('marks the errand stale when it has changed since it was read', async () => {
    mockedSave.mockRejectedValue(httpError(412));
    renderPlaces();

    fireEvent.click(openMap().getByRole('button', { name: `add ${mockPropertyDesignation}` }));

    await waitFor(() => {
      expect(useErrandStore.getState().stale).toBe(true);
    });
  });

  it('offers no adding, and no menu for a place with nothing to show on the map, when locked', () => {
    useErrandStore.getState().setErrand({ ...ERRAND, places: [{ street: mockStreet }] });
    render(<PlaceSection places={[{ street: mockStreet }]} locked />);

    expect(screen.queryByRole('button', { name: 'supporterrand:details.add_place' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'supporterrand:details.more_choices' })).not.toBeInTheDocument();
  });

  it('offers only removing a place with nothing to show on the map', () => {
    renderPlaces([{ street: mockStreet }]);
    expect(menuChoices()).toEqual(['supporterrand:details.remove_place']);
  });

  it('shows a place on the map, also when locked', () => {
    const place = { propertyDesignation: mockFullPropertyDesignation };
    useErrandStore.getState().setErrand({ ...ERRAND, places: [place] });
    render(<PlaceSection places={[place]} locked />);

    expect(menuChoices()).toEqual(['supporterrand:details.show_map']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'supporterrand:details.show_map', hidden: true }));
    expect(screen.getByText(`map of ${mockFullPropertyDesignation}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'supporterrand:place.close' }));
    expect(screen.queryByText(`map of ${mockFullPropertyDesignation}`)).not.toBeInTheDocument();
  });
});
