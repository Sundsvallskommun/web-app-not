'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { getSupportMeasures } from '@services/supportmanagement/support-measure-service';
import { useErrandStore, useNotesStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { noteFilesOf } from '../activity/notes/note-helpers';
import ErrandAttachments from '../attachments/errand-attachments.component';
import Placeholder from '../placeholder.component';
import ErrandAbout from './errand-about.component';
import SidebarSection from './sidebar-section.component';
import ErrandTodos from './todos/errand-todos.component';

/** The files of the errand's measures, which are errand attachments too, so the attachments follow when they change. */
const measureFilesOf = (errand?: EnrichedSupportErrand): string =>
  (errand?.measures ?? [])
    .flatMap(({ attachments }) => (attachments ?? []).flatMap(({ id }) => (id ? [id] : [])))
    .sort((first, second) => first.localeCompare(second))
    .join();

/** A file removed from the errand is gone from its to-dos too, which the errand held does not know. */
const readMeasuresAgain = (errandId: string) => {
  getSupportMeasures(errandId)
    .then((measures) => {
      useErrandStore.getState().setMeasures(errandId, measures);
    })
    .catch((error: unknown) => {
      console.error('Failed to read the to-dos again.', error);
    });
};

/** The errand's right-hand column: about the errand, related errands, to-dos and attachments. */
const ErrandSidebar = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const notes = useNotesStore((store) => store.notes);
  const noteFiles = notes.status === 'loaded' ? noteFilesOf(notes.notes) : '';
  return (
    <aside
      aria-label={t('supporterrand:sidebar.label')}
      className="bg-background-content border-t-1 lg:border-t-0 lg:border-l-1 border-divider grow lg:grow-0 lg:w-[44rem] lg:shrink-0"
    >
      <SidebarSection title={t('supporterrand:sidebar.about')}>
        <ErrandAbout errand={errand} />
      </SidebarSection>
      <SidebarSection title={t('supporterrand:sidebar.related')}>
        <Placeholder />
      </SidebarSection>
      <ErrandTodos errand={errand} />
      <ErrandAttachments
        errandId={errand?.id}
        locked={isClosedErrand(errand?.status)}
        linkedFiles={`${measureFilesOf(errand)};${noteFiles}`}
        onRemoved={() => {
          if (errand?.id) readMeasuresAgain(errand.id);
        }}
      />
    </aside>
  );
};

export default ErrandSidebar;
