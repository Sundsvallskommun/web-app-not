import { ErrandCountKey } from '@services/supportmanagement/errand-count-service';
import {
  Building,
  CircleCheckBig,
  CirclePause,
  FilePen,
  Files,
  FileUser,
  House,
  Inbox,
  type LucideIcon,
  Users,
} from 'lucide-react';

export interface SideNavItem {
  labelKey: string;
  icon: LucideIcon;
  /** Items without a page yet have no href and are shown disabled. */
  href?: string;
  countKey?: ErrandCountKey;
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
      { labelKey: 'my_errands', icon: FileUser, countKey: 'mine' },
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
      { labelKey: 'all_errands', icon: Files, href: '/arenden', countKey: 'all' },
      { labelKey: 'new_errands', icon: Inbox, countKey: 'new' },
      { labelKey: 'ongoing_errands', icon: FilePen, countKey: 'ongoing' },
      { labelKey: 'suspended_errands', icon: CirclePause, countKey: 'suspended' },
      { labelKey: 'closed_errands', icon: CircleCheckBig, countKey: 'closed' },
    ],
  },
];
