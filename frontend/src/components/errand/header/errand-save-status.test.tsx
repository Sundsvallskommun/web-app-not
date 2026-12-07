import { useErrandStore } from '@stores/index';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import ErrandSaveStatus from './errand-save-status.component';

describe('ErrandSaveStatus', () => {
  beforeEach(() => {
    useErrandStore.getState().reset();
  });

  it('says when the errand was saved', () => {
    render(<ErrandSaveStatus savedAt="2026-12-04T10:00:00" />);
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.saved');
  });

  it('says the errand is being saved while a save is pending', () => {
    useErrandStore.getState().beginSave();
    render(<ErrandSaveStatus savedAt="2026-12-04T10:00:00" />);
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.saving');
  });

  it('says the last save failed', () => {
    useErrandStore.getState().beginSave();
    useErrandStore.getState().endSave(true);
    render(<ErrandSaveStatus savedAt="2026-12-04T10:00:00" />);
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.save_failed');
  });
});
