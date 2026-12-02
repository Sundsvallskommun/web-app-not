import { ErrandCounts } from '@services/supportmanagement/errand-count-service';
import { Button, cx } from '@sk-web-gui/react';
import NextLink from 'next/link';
import { useTranslation } from 'react-i18next';

import SideNavCounter from './side-nav-counter.component';
import { SideNavItem } from './side-nav-items';

interface SideNavLinkProps {
  item: SideNavItem;
  open: boolean;
  active: boolean;
  counts: ErrandCounts;
}

export default function SideNavLink({ item, open, active, counts }: Readonly<SideNavLinkProps>) {
  const { t } = useTranslation();
  const label = t(`layout:side_nav.${item.labelKey}`);
  const Icon = item.icon;

  return (
    // Button.Component is the polymorphic export, so the item can be a real link.
    <Button.Component
      as={item.href ? NextLink : undefined}
      href={item.href}
      disabled={!item.href}
      // Tertiary disabled forces a grey background, so disabled items stay ghost.
      variant={item.href ? 'tertiary' : 'ghost'}
      showBackground={active}
      leftIcon={<Icon />}
      iconButton={!open}
      aria-label={open ? undefined : label}
      aria-current={active ? 'page' : undefined}
    >
      {open && (
        <span className={cx('flex w-full items-center justify-between gap-8', !active && 'font-normal')}>
          {label}
          {item.countKey && <SideNavCounter count={counts[item.countKey]} active={active} />}
        </span>
      )}
    </Button.Component>
  );
}
