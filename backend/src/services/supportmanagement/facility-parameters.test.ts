import { describe, expect, it } from 'vitest';

import {
  mockDistrictName,
  mockLatitude,
  mockLongitude,
  mockPropertyDesignation,
  mockSecondaryPropertyDesignation,
  mockStreet,
} from '@/tests/helpers/mock-data';

import { facilitiesFromParameters, facilityParameters } from './facility-parameters';

const searched = { propertyDesignation: mockPropertyDesignation, street: mockStreet, districtName: mockDistrictName };
const clicked = { propertyDesignation: mockSecondaryPropertyDesignation, lat: mockLatitude, lon: mockLongitude };
const clickedOnly = { lat: mockLatitude, lon: mockLongitude };

describe('facilityParameters', () => {
  it('writes one grouped parameter per field, every one with a value per facility', () => {
    expect(facilityParameters([searched, clickedOnly])).toEqual([
      { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', group: 'facility', values: [mockPropertyDesignation, ''] },
      { key: 'street', displayName: 'Adress', group: 'facility', values: [mockStreet, ''] },
      { key: 'districtname', displayName: 'Distriktnamn', group: 'facility', values: [mockDistrictName, ''] },
      { key: 'latitude', displayName: 'Latitud', group: 'facility', values: ['', String(mockLatitude)] },
      { key: 'longitude', displayName: 'Longitud', group: 'facility', values: ['', String(mockLongitude)] },
    ]);
  });

  it('writes empty lists for no facilities', () => {
    expect(facilityParameters([]).every(parameter => parameter.values.length === 0)).toBe(true);
  });
});

describe('facilitiesFromParameters', () => {
  it('reads back what it wrote', () => {
    expect(facilitiesFromParameters(facilityParameters([searched, clicked, clickedOnly]))).toEqual([searched, clicked, clickedOnly]);
  });

  it("reads Draken's facilities: no group, no coordinates, other parameters around them", () => {
    const draken = [
      { key: 'contactReason', values: ['Fråga'] },
      { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', values: [mockPropertyDesignation, mockSecondaryPropertyDesignation] },
      { key: 'districtname', displayName: 'Distriktnamn', values: [mockDistrictName, ''] },
      { key: 'street', displayName: 'Adress', values: [mockStreet, ''] },
    ];

    expect(facilitiesFromParameters(draken)).toEqual([searched, { propertyDesignation: mockSecondaryPropertyDesignation }]);
  });

  it('leaves out a position with neither a property designation nor both coordinates', () => {
    const parameters = [
      { key: 'propertyDesignation', values: ['', mockPropertyDesignation] },
      { key: 'street', values: [mockStreet, ''] },
      { key: 'latitude', values: [String(mockLatitude), ''] },
      { key: 'longitude', values: ['not a number', ''] },
    ];

    expect(facilitiesFromParameters(parameters)).toEqual([{ propertyDesignation: mockPropertyDesignation }]);
  });

  it('reads no facilities from an errand without facility parameters', () => {
    expect(facilitiesFromParameters([{ key: 'contactReason', values: ['Fråga'] }])).toEqual([]);
  });
});
