import { useErrandStore } from '@stores/index';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import NewErrand from './new-errand.component';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

describe('NewErrand', () => {
  beforeEach(() => {
    useErrandStore.getState().setErrand(undefined);
  });

  it('shows an empty errand to register', () => {
    render(<NewErrand />);
    expect(screen.getByRole('heading', { level: 1, name: 'supporterrand:new_errand' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'supporterrand:register_errand.button' })).toBeInTheDocument();
  });

  it('lets go of an errand opened before, so none of it shows on the new one', async () => {
    useErrandStore.getState().setErrand({ id: 'e1', version: 1, errandNumber: 'NOT-26120001', title: 'Ett ärende' });
    render(<NewErrand />);
    expect(await screen.findByRole('heading', { level: 1, name: 'supporterrand:new_errand' })).toBeInTheDocument();
    expect(useErrandStore.getState().errand).toBeUndefined();
    expect(screen.queryByText('NOT-26120001')).not.toBeInTheDocument();
  });
});
