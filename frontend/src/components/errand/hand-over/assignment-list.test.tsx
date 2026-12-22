import { render, screen } from '@testing-library/react';

import AssignmentList from './assignment-list.component';

const assignment = (status: string, statusCode: string) => ({
  relationId: statusCode,
  target: 'Kontakt Sundsvall',
  title: statusCode,
  status,
  statusCode,
});

describe('AssignmentList', () => {
  it('shows the CaseStatus text, coloured by status code: new blue, ongoing green and any other grey', () => {
    render(
      <AssignmentList
        assignments={[
          assignment('Inskickat', 'NEW'),
          assignment('Pågående', 'ONGOING'),
          assignment('Klart', 'SOLVED'),
          assignment('Komplettering', 'PENDING'),
        ]}
      />
    );

    const label = (text: string) => screen.getByText(text);
    expect(label('Inskickat')).toHaveAttribute('data-color', 'vattjom');
    expect(label('Inskickat')).toHaveAttribute('data-inverted', 'false');
    expect(label('Pågående')).toHaveAttribute('data-color', 'gronsta');
    expect(label('Klart')).toHaveAttribute('data-color', 'tertiary');
    expect(label('Klart')).toHaveAttribute('data-inverted', 'true');
    expect(label('Komplettering')).toHaveAttribute('data-color', 'tertiary');
  });
});
