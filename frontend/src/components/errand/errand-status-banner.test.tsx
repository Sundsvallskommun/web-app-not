import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ErrandStatusBanner from './errand-status-banner.component';

describe('ErrandStatusBanner', () => {
  it('says so when the errand is closed', () => {
    render(<ErrandStatusBanner errand={{ status: 'SOLVED' }} />);
    expect(screen.getByText('supporterrand:banner.closed')).toBeInTheDocument();
  });

  it.each([{ status: 'NEW' }, { status: undefined }, undefined])('shows nothing for %o', (errand) => {
    const { container } = render(<ErrandStatusBanner errand={errand} />);
    expect(container).toBeEmptyDOMElement();
  });
});
