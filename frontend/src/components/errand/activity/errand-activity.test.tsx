import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useFeatureFlagStore } from '../../../stores';
import ErrandActivity from './errand-activity.component';

const tabNames = () =>
  within(screen.getByRole('tablist'))
    .getAllByRole('tab')
    .map((tab) => tab.textContent);

describe('ErrandActivity', () => {
  beforeEach(() => {
    useFeatureFlagStore.getState().reset();
  });

  it('shows the notes, messages and log tabs when the log is switched on', () => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: true });
    render(<ErrandActivity />);

    expect(screen.getByRole('heading', { level: 2, name: 'supporterrand:activity.title' })).toBeInTheDocument();
    expect(tabNames()).toEqual([
      'supporterrand:activity.tabs.notes',
      'supporterrand:activity.tabs.messages',
      'supporterrand:activity.tabs.log',
    ]);
  });

  it('hides the log tab when the feature flag is off', () => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: false });
    render(<ErrandActivity />);

    expect(tabNames()).toEqual(['supporterrand:activity.tabs.notes', 'supporterrand:activity.tabs.messages']);
  });

  it('opens on the notes tab and switches tab on click', () => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: true });
    render(<ErrandActivity />);

    const notes = screen.getByRole('tab', { name: 'supporterrand:activity.tabs.notes' });
    const log = screen.getByRole('tab', { name: 'supporterrand:activity.tabs.log' });
    expect(notes).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(log);

    expect(log).toHaveAttribute('aria-selected', 'true');
    expect(notes).toHaveAttribute('aria-selected', 'false');
  });
});
