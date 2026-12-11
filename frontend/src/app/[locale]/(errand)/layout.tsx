import DefaultLayout from '@layouts/default-layout/default-layout.component';
import Main from '@layouts/main/main.component';
import { ReactNode } from 'react';

/** The errand pages: an existing errand (/arende) and a new one (/registrera). */
export default function ErrandLayout({ children }: { children: ReactNode }) {
  return (
    <DefaultLayout fullBleed hideSideNav>
      <Main fullBleed>{children}</Main>
    </DefaultLayout>
  );
}
