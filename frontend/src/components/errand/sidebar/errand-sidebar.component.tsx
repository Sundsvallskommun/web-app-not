'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useMessagesStore, useNotesStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { messageFilesOf } from '../activity/messages/message-helpers';
import { noteFilesOf } from '../activity/notes/note-helpers';
import ErrandAttachments from '../attachments/errand-attachments.component';
import { measureFilesOf } from '../measures/measure-helpers';
import { readMeasures } from '../measures/read-measures';
import Placeholder from '../placeholder.component';
import ErrandAbout from './errand-about.component';
import SidebarSection from './sidebar-section.component';
import ErrandTodos from './todos/errand-todos.component';

/** The errand's right-hand column: about the errand, related errands, to-dos and attachments. */
const ErrandSidebar = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const notes = useNotesStore((store) => store.notes);
  const noteFileIds = notes.status === 'loaded' ? noteFilesOf(notes.notes) : [];
  const messages = useMessagesStore((store) => store.messages);
  const messageFiles = messages.status === 'loaded' ? messageFilesOf(messages.messages) : [];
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
        linkedFiles={`${measureFilesOf(errand)};${noteFileIds.join()};${messageFiles.map(({ id }) => id).join()}`}
        holders={{ messageFiles, noteFileIds }}
        onRemoved={() => {
          if (errand?.id) readMeasures(errand.id);
        }}
      />
    </aside>
  );
};

export default ErrandSidebar;
