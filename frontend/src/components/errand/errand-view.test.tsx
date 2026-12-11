import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ErrandView from './errand-view.component';

// The errand view guards leaving it, which needs the App Router.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe('ErrandView', () => {
  it('shows an existing errand in the header', () => {
    render(<ErrandView errand={{ errandNumber: 'NOT-11122333', title: 'Ett ärende' }} />);
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('heading', { level: 1, name: 'Ett ärende' })).toBeInTheDocument();
    expect(within(header).getByText(/NOT-11122333/)).toBeInTheDocument();
  });

  it('shows an empty, new errand when given none', () => {
    render(<ErrandView />);
    expect(screen.getByRole('heading', { level: 1, name: 'supporterrand:new_errand' })).toBeInTheDocument();
  });

  it('lays out the cards and the sidebar sections', () => {
    render(<ErrandView />);
    const mainHeadings = screen.getAllByRole('heading', { level: 2 }).filter((heading) => !heading.closest('aside'));
    expect(mainHeadings.map((heading) => heading.textContent)).toEqual([
      'supporterrand:details.title',
      'supporterrand:customer_actions.card_title',
      'supporterrand:activity.title',
    ]);

    const sidebar = screen.getByRole('complementary', { name: 'supporterrand:sidebar.label' });
    expect(
      within(sidebar)
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      'supporterrand:sidebar.about',
      'supporterrand:sidebar.related',
      'supporterrand:sidebar.todos',
      'supporterrand:sidebar.attachments',
    ]);
  });
});
