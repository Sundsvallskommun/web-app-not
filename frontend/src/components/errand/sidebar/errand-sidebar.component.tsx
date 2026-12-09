'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import ErrandAttachments from '../attachments/errand-attachments.component';
import Placeholder from '../placeholder.component';
import ErrandAbout from './errand-about.component';
import SidebarSection from './sidebar-section.component';

/** The errand's right-hand column: about the errand, related errands, to-dos and attachments. */
const ErrandSidebar = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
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
      <SidebarSection title={t('supporterrand:sidebar.todos')}>
        <Placeholder />
      </SidebarSection>
      <ErrandAttachments errandId={errand?.id} locked={isClosedErrand(errand?.status)} />
    </aside>
  );
};

export default ErrandSidebar;
