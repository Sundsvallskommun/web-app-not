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
    useUiStore.setState({ sideNavOpen: true, errandListQuery: '' });
  });

  it('marks the current page and links to it', () => {
    render(<SideNav />);

    const myWork = screen.getByRole('link', { name: /my_work/ });
    expect(myWork).toHaveAttribute('href', '/oversikt');
    expect(myWork).toHaveAttribute('aria-current', 'page');
  });

  it('shows Mitt arbete on its own, without a heading', () => {
    render(<SideNav />);

    expect(screen.getAllByText(/my_work/)).toHaveLength(1);
    expect(screen.getByText('layout:side_nav.customers')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /my_errands/ })).not.toBeInTheDocument();
  });

  it('links each errand list to its view, keeping the latest filters', () => {
    mocks.pathname = '/arenden';
    useUiStore.setState({ errandListQuery: 'vy=nya&page=3&size=12&sort=touched,desc&priority=HIGH' });
    render(<SideNav />);

    const newErrands = screen.getByRole('link', { name: /new_errands/ });
    expect(newErrands).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /all_errands/ })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: /suspended_errands/ })).toHaveAttribute(
      'href',
      '/arenden?vy=parkerade&page=1&size=12&sort=touched%2Cdesc&priority=HIGH'
    );
    expect(screen.queryByRole('link', { name: /closed_errands/ })).not.toBeInTheDocument();
  });

  it('marks no errand list away from the list page', () => {
    useUiStore.setState({ errandListQuery: 'vy=nya' });
    render(<SideNav />);
    expect(screen.getByRole('link', { name: /new_errands/ })).not.toHaveAttribute('aria-current');
  });

  it('disables items without a page yet', () => {
    render(<SideNav />);

    expect(screen.getByRole('button', { name: /organizations/ })).toBeDisabled();
  });

  it('opens a new errand in a tab of its own', () => {
    render(<SideNav />);

    const newErrand = screen.getByRole('link', { name: 'layout:side_nav.new_errand' });
    expect(newErrand).toHaveAttribute('href', '/registrera');
    expect(newErrand).toHaveAttribute('target', '_blank');
  });

  it('shows counters, capped at 999', () => {
    mocks.counts = { all: 1200, new: 0, ongoing: 2, suspended: 1 };
    render(<SideNav />);

    expect(screen.getByRole('link', { name: /ongoing_errands/ })).toHaveTextContent('2');
    expect(screen.getByRole('link', { name: /all_errands/ })).toHaveTextContent('999+');
  });

  it('collapses to icons with accessible names', () => {
    render(<SideNav />);

    fireEvent.click(screen.getByRole('button', { name: /collapse/ }));

    expect(useUiStore.getState().sideNavOpen).toBe(false);
    expect(screen.queryByText(/my_work/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my_work/ })).toHaveAttribute('aria-label');
    expect(screen.getByRole('button', { name: /expand/ })).toHaveAttribute('aria-expanded', 'false');
  });
});
