import DefaultLayout from '@layouts/default-layout/default-layout.component';
import Main from '@layouts/main/main.component';
import { ReactNode } from 'react';

export default function ArendeLayout({ children }: { children: ReactNode }) {
  return (
    <DefaultLayout fullBleed hideSideNav>
      <Main fullBleed>{children}</Main>
    </DefaultLayout>
  );
}
