import { render, screen } from '@testing-library/react';
import { mockPropertyDesignation, mockPropertyTract } from '@utils/test/mock-data';
import { describe, expect, it } from 'vitest';

import PropertyTable from './property-table.component';

describe('PropertyTable', () => {
  it('shows an empty state when nothing is selected', () => {
    render(<PropertyTable features={[]} />);
    expect(screen.getByText('supporterrand:place.properties_empty')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('lists selected properties and skips other features', () => {
    render(
      <PropertyTable
        features={[
          {
            id: 'Fastighet_yta.1',
            layerTitle: 'Fastigheter',
            properties: {
              FBET: mockPropertyDesignation,
              TRAKT: mockPropertyTract,
              AREA: 12345,
              link: 'https://fbwebb.example/r?UUID=1',
            },
          },
          { id: 'other.1', layerTitle: 'Annat', properties: { NAMN: 'x' } },
        ]}
      />
    );

    expect(screen.getByText('supporterrand:place.properties_heading')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByRole('cell', { name: mockPropertyDesignation })).toBeInTheDocument();
    expect(screen.getByText('12 345 m²')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://fbwebb.example/r?UUID=1');
  });
});
