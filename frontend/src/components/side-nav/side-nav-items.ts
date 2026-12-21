import { ErrandListView } from '@components/errand-list/errand-list-views';
import { ErrandCountKey } from '@services/supportmanagement/errand-count-service';
import { Building, CirclePause, FilePen, Files, House, Inbox, type LucideIcon, Users } from 'lucide-react';

export interface SideNavItem {
  labelKey: string;
  icon: LucideIcon;
  /** Items without a page yet have no href and are shown disabled. */
  href?: string;
  countKey?: ErrandCountKey;
  /** For the errand lists, which all live on /arenden. */
  view?: ErrandListView;
}

interface SideNavGroup {
  /** Shown as the group's heading; a group without one stands on its own. */
  labelKey?: string;
  items: SideNavItem[];
}

export const sideNavGroups: SideNavGroup[] = [
  {
    items: [{ labelKey: 'my_work', icon: House, href: '/oversikt' }],
  },
  {
    labelKey: 'customers',
    items: [
      { labelKey: 'organizations', icon: Building },
      { labelKey: 'private_persons', icon: Users },
    ],
  },
  {
    labelKey: 'errands',
    items: [
      { labelKey: 'all_errands', icon: Files, href: '/arenden', view: 'alla', countKey: 'all' },
      { labelKey: 'new_errands', icon: Inbox, href: '/arenden', view: 'nya', countKey: 'new' },
      { labelKey: 'ongoing_errands', icon: FilePen, href: '/arenden', view: 'oppna', countKey: 'ongoing' },
      { labelKey: 'suspended_errands', icon: CirclePause, href: '/arenden', view: 'parkerade', countKey: 'suspended' },
    ],
  },
];
