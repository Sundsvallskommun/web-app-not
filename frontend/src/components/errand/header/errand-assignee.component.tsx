'use client';

import { Button, PopupMenu } from '@sk-web-gui/react';
import { ChevronDown, UserPen } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { useAdmins } from '../../admins/use-admins';
import { StoredErrand } from '../save/stored-errand';
import AssignErrandModal from './assign-errand-modal.component';
import { useTakeErrand } from './use-take-errand';

/** Who handles the errand, and a menu to take it or hand it to a colleague. Locked once the errand is closed. */
const ErrandAssignee = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const admins = useAdmins();
  const { take, saving, isMine } = useTakeErrand(errand);
  const [assigningOther, setAssigningOther] = useState(false);

  const assignee = errand.assignedUserId;
  const assigneeName = admins?.find((admin) => admin.username === assignee)?.displayName ?? assignee;

  // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
  return (
    <div className="relative">
      <PopupMenu position="under" align="start">
        <PopupMenu.Button
          variant="ghost"
          size="sm"
          className="font-normal text-base"
          leftIcon={<UserPen size={16} />}
          rightIcon={<ChevronDown size={16} />}
          disabled={isClosedErrand(errand.status) || saving}
          aria-label={`${t('supporterrand:header.assignee_menu')}: ${assigneeName ?? t('supporterrand:header.unassigned')}`}
        >
          {assigneeName ?? <span className="italic">{t('supporterrand:header.unassigned')}</span>}
        </PopupMenu.Button>
        <PopupMenu.Panel>
          <PopupMenu.Items>
            {isMine ? null : (
              <PopupMenu.Item>
                <Button onClick={() => void take()}>{t('supporterrand:assign_errand.take')}</Button>
              </PopupMenu.Item>
            )}
            <PopupMenu.Item>
              <Button
                onClick={() => {
                  setAssigningOther(true);
                }}
              >
                {t('supporterrand:assign_errand.assign_other')}
              </Button>
            </PopupMenu.Item>
          </PopupMenu.Items>
        </PopupMenu.Panel>
      </PopupMenu>
      {assigningOther ?
        <AssignErrandModal
          errand={errand}
          admins={admins}
          onClose={() => {
            setAssigningOther(false);
          }}
        />
      : null}
    </div>
  );
};

export default ErrandAssignee;
