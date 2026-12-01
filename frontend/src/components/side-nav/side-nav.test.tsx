import { ErrandCounts } from '@services/supportmanagement/errand-count-service';
import { useUiStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SideNav from './side-nav.component';

const mocks = vi.hoisted((): { pathname: string; counts: ErrandCounts } => ({
  pathname: '/oversikt',
  counts: {},
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
vi.mock('./use-errand-counts', () => ({ useErrandCounts: () => mocks.counts }));

describe('SideNav', () => {
  beforeEach(() => {
    mocks.pathname = '/oversikt';
    mocks.counts = {};
  });

  afterEach(() => {
    useUiStore.setState({ sideNavOpen: true });
  });

  it('marks the current page and links to it', () => {
    render(<SideNav />);

    const overview = screen.getByRole('link', { name: /overview/ });
    expect(overview).toHaveAttribute('href', '/oversikt');
    expect(overview).toHaveAttribute('aria-current', 'page');
  });

  it('disables items without a page yet', () => {
    render(<SideNav />);

    expect(screen.getByRole('button', { name: /organizations/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'layout:side_nav.new_errand' })).toBeDisabled();
  });

  it('shows counters, capped at 999', () => {
    mocks.counts = { mine: 3, all: 1200, new: 0, ongoing: 2, suspended: 1, closed: 5 };
    render(<SideNav />);

    expect(screen.getByRole('button', { name: /my_errands/ })).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: /all_errands/ })).toHaveTextContent('999+');
  });

  it('collapses to icons with accessible names', () => {
    render(<SideNav />);

    fireEvent.click(screen.getByRole('button', { name: /collapse/ }));

    expect(useUiStore.getState().sideNavOpen).toBe(false);
    expect(screen.queryByText(/my_work/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /overview/ })).toHaveAttribute('aria-label');
    expect(screen.getByRole('button', { name: /expand/ })).toHaveAttribute('aria-expanded', 'false');
  });
});
