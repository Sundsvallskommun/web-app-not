'use client';

import 'dayjs/locale/sv';

import { getSupportMetadata } from '@services/supportmanagement/support-metadata-service';
import { getMe } from '@services/user-service/user-service';
import { GuiProvider } from '@sk-web-gui/react';
import { useMetadataStore, useUserStore } from '@stores/index';
import { useLocalStorage } from '@utils/use-localstorage.hook';
import dayjs from 'dayjs';
import updateLocale from 'dayjs/plugin/updateLocale';
import utc from 'dayjs/plugin/utc';
import { ReactNode, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';

dayjs.extend(utc);
dayjs.locale('sv');
dayjs.extend(updateLocale);
dayjs.updateLocale('sv', {
  months: [
    'Januari',
    'Februari',
    'Mars',
    'April',
    'Maj',
    'Juni',
    'Juli',
    'Augusti',
    'September',
    'Oktober',
    'November',
    'December',
  ],
  monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dec'],
});

interface ClientApplicationProps {
  children: ReactNode;
}

const AppLayout = ({ children }: ClientApplicationProps) => {
  const colorScheme = useLocalStorage(useShallow((state) => state.colorScheme));
  const setUser = useUserStore((state) => state.setUser);
  const setSupportMetadata = useMetadataStore((state) => state.setSupportMetadata);

  useEffect(() => {
    getMe()
      .then(async (res) => {
        if (!res.data) return;
        setUser(res.data);
        // The metadata endpoint is limited to handlers, and kept in localStorage between reloads.
        if (res.data.permissions.canEditSupportManagement && useMetadataStore.getState().isStale()) {
          setSupportMetadata(await getSupportMetadata());
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to load the current user or the SupportManagement metadata.', error);
      });
  }, [setUser, setSupportMetadata]);

  return (
    <GuiProvider colorScheme={colorScheme}>
      {children}
      {/* <InactivityMonitor /> */}
    </GuiProvider>
  );
};

export default AppLayout;
