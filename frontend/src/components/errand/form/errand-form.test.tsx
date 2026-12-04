import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { useController } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import ErrandForm from './errand-form.component';
import { ErrandFormValues } from './errand-form-values';

const Fields = () => {
  const description = useController<ErrandFormValues, 'description'>({ name: 'description' });
  const labels = useController<ErrandFormValues, 'labels'>({ name: 'labels' });
  return (
    <>
      <input aria-label="description" {...description.field} />
      <button
        onClick={() => {
          labels.field.onChange([{ id: 'mine' }]);
        }}
      >
        {labels.field.value.map(({ id }) => id).join()}
      </button>
    </>
  );
};

const form = (errand: EnrichedSupportErrand) => (
  <ErrandForm errand={errand}>
    <Fields />
  </ErrandForm>
);
const errand = { description: 'saved', labels: [{ id: 'saved' }] };
const changed = { description: 'changed', labels: [{ id: 'changed' }] };

describe('ErrandForm', () => {
  it('follows the errand in fields that are not edited', () => {
    const { rerender } = render(form(errand));
    rerender(form(changed));
    expect(screen.getByLabelText('description')).toHaveValue('changed');
    expect(screen.getByRole('button')).toHaveTextContent('changed');
  });

  it('keeps an edited description when the errand changes, and follows the rest', () => {
    const { rerender } = render(form(errand));
    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'mine' } });
    rerender(form(changed));
    expect(screen.getByLabelText('description')).toHaveValue('mine');
    expect(screen.getByRole('button')).toHaveTextContent('changed');
  });

  it('keeps edited labels when the errand changes, and follows the rest', () => {
    const { rerender } = render(form(errand));
    fireEvent.click(screen.getByRole('button'));
    rerender(form(changed));
    expect(screen.getByLabelText('description')).toHaveValue('changed');
    expect(screen.getByRole('button')).toHaveTextContent('mine');
  });
});
