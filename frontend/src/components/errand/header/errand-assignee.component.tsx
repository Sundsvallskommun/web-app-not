'use client';

import { UserPen } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Who handles the errand. Shows the user id until handlers can be looked up by name. */
const ErrandAssignee = ({ assignedUserId }: { assignedUserId?: string }) => {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-8">
      <UserPen size={16} aria-hidden="true" />
      <span className="sr-only">{t('supporterrand:header.assignee')} </span>
      {assignedUserId ?? <span className="italic">{t('supporterrand:header.unassigned')}</span>}
    </span>
  );
};

export default ErrandAssignee;
