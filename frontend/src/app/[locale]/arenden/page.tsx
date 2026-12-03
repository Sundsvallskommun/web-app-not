import AllErrands from '@components/errand-list/all-errands.component';
import DefaultLayout from '@layouts/default-layout/default-layout.component';
import Main from '@layouts/main/main.component';
import { Suspense } from 'react';

// TODO: The Figma's list search, filters, export and map view don't exist yet.
export default function ArendenPage() {
  return (
    <DefaultLayout>
      <Main>
        <Suspense>
          <AllErrands />
        </Suspense>
      </Main>
    </DefaultLayout>
  );
}
