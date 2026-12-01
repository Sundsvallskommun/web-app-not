import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ErrandView from './errand-view.component';

describe('ErrandView', () => {
  it('shows an existing errand', () => {
    render(<ErrandView errand={{ errandNumber: 'NOT-11122333', title: 'Ett ärende' }} />);
    expect(screen.getByRole('heading', { name: 'Ett ärende' })).toBeInTheDocument();
    expect(screen.getByText(/NOT-11122333/)).toBeInTheDocument();
  });

  it('shows an empty, new errand when given none', () => {
    render(<ErrandView />);
    expect(screen.getByRole('heading', { name: 'supporterrand:new_errand' })).toBeInTheDocument();
  });
});
