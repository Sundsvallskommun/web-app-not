'use client';

import { Button, PopupMenu } from '@sk-web-gui/react';
import { EllipsisVertical } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand, isSuspendedErrand } from '../../../config/supportmanagement';
import { StoredErrand } from '../save/stored-errand';
import ChangePriorityModal from './change-priority-modal.component';
import ChangeStatusModal from './change-status-modal.component';
import { useTakeErrand } from './use-take-errand';

type MenuAction = 'change_priority' | 'change_status' | 'mark_secret' | 'hand_over';

const MENU_GROUPS: MenuAction[][] = [['change_priority', 'change_status', 'mark_secret'], ['hand_over']];

/** Actions only the errand's handler may take. The backend refuses them from anyone else. */
const HANDLER_ACTIONS: ReadonlySet<MenuAction> = new Set(['change_priority', 'change_status']);

/** Further errand actions, disabled on a closed errand. Rows without a dialog yet are placeholders. */
const ErrandMoreMenu = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const { isMine } = useTakeErrand(errand);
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
          {/* Keyed on isMine: PopupMenu reads its items' state when they mount. */}
          <PopupMenu.Items key={String(isMine)}>
            {MENU_GROUPS.map((group) => (
              <PopupMenu.Group key={group.join()}>
                {group.map((action) => (
                  <PopupMenu.Item key={action} disabled={HANDLER_ACTIONS.has(action) && !isMine}>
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
    </div>
  );
};

export default ErrandMoreMenu;
