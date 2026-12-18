'use client';

import { Button, PopupMenu } from '@sk-web-gui/react';
import { EllipsisVertical } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand, isSuspendedErrand } from '../../../config/supportmanagement';
import HandOverModal from '../hand-over/hand-over-modal.component';
import { StoredErrand } from '../save/stored-errand';
import ChangePriorityModal from './change-priority-modal.component';
import ChangeStatusModal from './change-status-modal.component';

type MenuAction = 'change_priority' | 'change_status' | 'mark_secret' | 'hand_over';

const MENU_GROUPS: MenuAction[][] = [['change_priority', 'change_status', 'mark_secret'], ['hand_over']];

/**
 * Further errand actions, for anyone, whoever the handler is; disabled on a closed errand. Rows without a dialog yet are
 * placeholders.
 */
const ErrandMoreMenu = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const [openAction, setOpenAction] = useState<MenuAction>();
  const close = () => {
    setOpenAction(undefined);
  };

  // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
  return (
    <div className="relative">
      <PopupMenu position="under" align="end">
        <PopupMenu.Button
          variant="secondary"
          leftIcon={<EllipsisVertical />}
          disabled={isClosedErrand(errand.status) || isSuspendedErrand(errand.status)}
        >
          {t('supporterrand:header.more')}
        </PopupMenu.Button>
        <PopupMenu.Panel>
          <PopupMenu.Items>
            {MENU_GROUPS.map((group) => (
              <PopupMenu.Group key={group.join()}>
                {group.map((action) => (
                  <PopupMenu.Item key={action}>
                    <Button
                      onClick={() => {
                        setOpenAction(action);
                      }}
                    >
                      {t(`supporterrand:header.menu.${action}`)}
                    </Button>
                  </PopupMenu.Item>
                ))}
              </PopupMenu.Group>
            ))}
          </PopupMenu.Items>
        </PopupMenu.Panel>
      </PopupMenu>
      {openAction === 'change_status' ?
        <ChangeStatusModal errand={errand} onClose={close} />
      : null}
      {openAction === 'change_priority' ?
        <ChangePriorityModal errand={errand} onClose={close} />
      : null}
      {openAction === 'hand_over' ?
        <HandOverModal errand={errand} onClose={close} />
      : null}
    </div>
  );
};

export default ErrandMoreMenu;
