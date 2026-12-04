import { ErrandListView } from '@components/errand-list/errand-list-views';
import { ErrandCountKey } from '@services/supportmanagement/errand-count-service';
import { Building, CirclePause, FilePen, Files, FileUser, House, Inbox, type LucideIcon, Users } from 'lucide-react';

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
  labelKey: string;
  items: SideNavItem[];
}

export const sideNavGroups: SideNavGroup[] = [
  {
    labelKey: 'my_work',
    items: [
      { labelKey: 'overview', icon: House, href: '/oversikt' },
      { labelKey: 'my_errands', icon: FileUser, href: '/arenden', view: 'mina', countKey: 'mine' },
    ],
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
