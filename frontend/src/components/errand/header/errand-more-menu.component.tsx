'use client';

import { Button, PopupMenu } from '@sk-web-gui/react';
import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const MENU_GROUPS = [['change_priority', 'change_status', 'mark_secret'], ['hand_over']] as const;

/** Further errand actions. The rows are placeholders until each action is built. */
const ErrandMoreMenu = () => {
  const { t } = useTranslation();
  // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
  return (
    <div className="relative">
      <PopupMenu position="under" align="end">
        <PopupMenu.Button variant="secondary" leftIcon={<EllipsisVertical />}>
          {t('supporterrand:header.more')}
        </PopupMenu.Button>
        <PopupMenu.Panel>
          <PopupMenu.Items>
            {MENU_GROUPS.map((group) => (
              <PopupMenu.Group key={group.join()}>
                {group.map((action) => (
                  <PopupMenu.Item key={action}>
                    <Button>{t(`supporterrand:header.menu.${action}`)}</Button>
                  </PopupMenu.Item>
                ))}
              </PopupMenu.Group>
            ))}
          </PopupMenu.Items>
        </PopupMenu.Panel>
      </PopupMenu>
    </div>
  );
};

export default ErrandMoreMenu;
