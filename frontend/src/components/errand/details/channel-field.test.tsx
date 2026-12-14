import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useWatch } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import { CHANNELS } from '../../../config/supportmanagement';
import ErrandForm from '../form/errand-form.component';
import { ErrandFormValues } from '../form/errand-form-values';
import ChannelField from './channel-field.component';

const FormValues = () => <output>{JSON.stringify(useWatch<ErrandFormValues>())}</output>;
const formValues = () => JSON.parse(screen.getByRole('status').textContent) as ErrandFormValues;

const renderField = (errand?: EnrichedSupportErrand, disabled = false) =>
  render(
    <ErrandForm errand={errand}>
      <ChannelField disabled={disabled} />
      <FormValues />
    </ErrandForm>
  );

const select = () => screen.getByRole('combobox');
const optionValues = () =>
  within(select())
    .getAllByRole('option')
    .map((option) => option.getAttribute('value'));

describe('ChannelField', () => {
  it('offers every channel, Phone for a new errand', () => {
    renderField();
    expect(select()).toHaveValue('PHONE');
    expect(optionValues()).toEqual(CHANNELS);
  });

  it('puts the chosen channel in the form', () => {
    renderField({ id: 'errand', channel: 'PHONE' });
    fireEvent.change(select(), { target: { value: 'ESERVICE' } });
    expect(formValues().channel).toBe('ESERVICE');
  });

  it('asks for a channel when a stored errand has none', () => {
    renderField({ id: 'errand' });
    expect(select()).toHaveValue('');
    expect(within(select()).getByRole('option', { name: 'supporterrand:details.choose_channel' })).toBeDisabled();
  });

  it('cannot be changed when disabled', () => {
    renderField({ id: 'errand', channel: 'PHONE' }, true);
    expect(select()).toBeDisabled();
  });
});
