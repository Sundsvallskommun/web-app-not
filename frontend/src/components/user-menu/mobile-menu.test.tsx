import { emptyUser } from '@services/user-service/defaults';
import { useUserStore } from '@stores/index';
import { fireEvent, render, screen } from '@testing-library/react';
import { mockFirstName, mockLastName } from '@utils/test/mock-data';
import { afterEach, describe, expect, it } from 'vitest';

import MobileMenu from './mobile-menu.component';

describe('MobileMenu', () => {
  afterEach(() => {
    useUserStore.getState().reset();
  });

  it('opens from the menu button and shows the full name and a logout link', () => {
    useUserStore.getState().setUser({ ...emptyUser, firstName: mockFirstName, lastName: mockLastName });
    render(<MobileMenu />);

    fireEvent.click(screen.getByRole('button', { name: /menu/i }));

    expect(screen.getByText(`${mockFirstName} ${mockLastName}`)).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /logout/i })).toHaveAttribute('href', '/logout');
  });
});
