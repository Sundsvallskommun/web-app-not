import ErrandList from '@components/errand-list/errand-list.component';
import DefaultLayout from '@layouts/default-layout/default-layout.component';
import Main from '@layouts/main/main.component';
import { Suspense } from 'react';

// TODO: The Figma's export and map view don't exist yet.
export default function ArendenPage() {
  return (
    <DefaultLayout>
      <Main>
        <Suspense>
          <ErrandList />
        </Suspense>
      </Main>
    </DefaultLayout>
  );
}
