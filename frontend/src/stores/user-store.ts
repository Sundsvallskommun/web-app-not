import { User } from '@data-contracts/backend/data-contracts';
import { emptyUser } from '@services/user-service/defaults';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface UserState {
  user: User;
}

interface UserActions {
  setUser: (user: User) => void;
  reset: () => void;
}

type UserStore = UserState & UserActions;

const initialState: UserState = {
  user: emptyUser,
};

export const useUserStore = create<UserStore>()(
  devtools(
    (set) => ({
      ...initialState,
      setUser: (user) => {
        set({ user });
      },
      reset: () => {
        set(initialState);
      },
    }),
    { name: 'user-store', enabled: __DEV__ }
  )
);
