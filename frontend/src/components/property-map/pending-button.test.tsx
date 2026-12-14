import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import PendingButton from './pending-button.component';

describe('PendingButton', () => {
  it('takes no more clicks while its work runs, and takes them again once it settles', async () => {
    let finish: () => void = () => undefined;
    let runs = 0;
    const work = () => {
      runs += 1;
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    };
    render(<PendingButton onClick={work}>Lägg till</PendingButton>);
    const button = screen.getByRole('button');

    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(runs).toBe(1);

    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(button).toBeEnabled();
  });
});
