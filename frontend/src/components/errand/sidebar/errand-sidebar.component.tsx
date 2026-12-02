'use client';

import { useTranslation } from 'react-i18next';

import Placeholder from '../placeholder.component';
import SidebarSection from './sidebar-section.component';

/** The errand's right-hand column: about the errand, related errands, to-dos and attachments. */
const ErrandSidebar = () => {
  const { t } = useTranslation();
  return (
    <aside
      aria-label={t('supporterrand:sidebar.label')}
      className="bg-background-content border-t-1 lg:border-t-0 lg:border-l-1 border-divider grow lg:grow-0 lg:w-[44rem] lg:shrink-0"
    >
      <SidebarSection title={t('supporterrand:sidebar.about')}>
        <Placeholder />
      </SidebarSection>
      <SidebarSection title={t('supporterrand:sidebar.related')}>
        <Placeholder />
      </SidebarSection>
      <SidebarSection title={t('supporterrand:sidebar.todos')}>
        <Placeholder />
      </SidebarSection>
      <SidebarSection title={t('supporterrand:sidebar.attachments')}>
        <Placeholder />
      </SidebarSection>
    </aside>
  );
};

export default ErrandSidebar;
