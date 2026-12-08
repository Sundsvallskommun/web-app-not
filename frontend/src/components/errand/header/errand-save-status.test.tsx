import { useErrandStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { useController } from 'react-hook-form';
import { beforeEach, describe, expect, it } from 'vitest';

import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import ErrandSaveStatus from './errand-save-status.component';

const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  return <input aria-label="description" {...field} />;
};

const renderStatus = () =>
  render(
    <ErrandForm errand={{ description: 'saved' }}>
      <Description />
      <ErrandSaveStatus savedAt="2026-12-04T10:00:00" />
    </ErrandForm>
  );

const change = () => {
  fireEvent.change(screen.getByLabelText('description'), { target: { value: 'changed' } });
};

describe('ErrandSaveStatus', () => {
  beforeEach(() => {
    useErrandStore.getState().reset();
  });

  it('says when the errand was saved', () => {
    renderStatus();
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.saved');
  });

  it('says there are changes not saved yet', () => {
    renderStatus();
    change();
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.unsaved');
  });

  it('says the errand is being saved while a save is pending, even with changes', () => {
    useErrandStore.getState().beginSave();
    renderStatus();
    change();
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.saving');
  });

  it('says the last save failed', () => {
    useErrandStore.getState().beginSave();
    useErrandStore.getState().endSave(true);
    renderStatus();
    expect(screen.getByRole('status')).toHaveTextContent('supporterrand:header.save_failed');
  });
});
