import Dashboard from '@components/dashboard/dashboard.component';
import DefaultLayout from '@layouts/default-layout/default-layout.component';
import Main from '@layouts/main/main.component';
import { Suspense } from 'react';

export default function OversiktPage() {
  return (
    <DefaultLayout>
      <Main>
        {/* Mina ärenden keeps its tab, page and sorting in the URL. */}
        <Suspense>
          <Dashboard />
        </Suspense>
      </Main>
    </DefaultLayout>
  );
}
