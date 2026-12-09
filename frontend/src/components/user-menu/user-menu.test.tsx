import { emptyUser } from '@services/user-service/defaults';
import { useUserStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { mockFirstName, mockLastName } from '@utils/test/mock-data';
import { afterEach, describe, expect, it } from 'vitest';

import UserMenu from './user-menu.component';

describe('UserMenu', () => {
  afterEach(() => {
    useUserStore.getState().reset();
  });

  it('shows the full name and a logout link in the dropdown', () => {
    useUserStore.getState().setUser({ ...emptyUser, firstName: mockFirstName, lastName: mockLastName });
    render(<UserMenu />);

    fireEvent.click(screen.getByRole('button', { name: `${mockFirstName} ${mockLastName}` }));

    expect(screen.getByRole('menuitem', { name: /logout/i })).toHaveAttribute('href', '/logout');
  });
});
