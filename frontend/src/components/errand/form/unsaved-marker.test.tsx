import { fireEvent, render, screen } from '@testing-library/react';
import { useController, useFormContext } from 'react-hook-form';
import { describe, expect, it } from 'vitest';

import ErrandForm from './errand-form.component';
import { ErrandFormValues } from './errand-form-values';
import UnsavedMarker from './unsaved-marker.component';

const Description = () => {
  const { field } = useController<ErrandFormValues, 'description'>({ name: 'description' });
  const { resetField, getValues } = useFormContext<ErrandFormValues>();
  return (
    <>
      <input aria-label="description" {...field} />
      <button
        onClick={() => {
          resetField('description', { defaultValue: getValues('description') });
        }}
      >
        saved
      </button>
      <UnsavedMarker name="description" />
    </>
  );
};

describe('UnsavedMarker', () => {
  it('marks a changed field until it is saved', () => {
    render(
      <ErrandForm errand={{ description: 'saved' }}>
        <Description />
      </ErrandForm>
    );
    expect(screen.queryByText('supporterrand:details.unsaved')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('description'), { target: { value: 'changed' } });
    expect(screen.getByText('supporterrand:details.unsaved')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'saved' }));
    expect(screen.queryByText('supporterrand:details.unsaved')).not.toBeInTheDocument();
  });
});
