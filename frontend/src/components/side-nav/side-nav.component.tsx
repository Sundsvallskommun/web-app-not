'use client';

import DeployInfo from '@components/deploy-info/deploy-info.component';
import { errandListHref, parseErrandListParams } from '@components/errand-list/errand-list-params';
import { Button, cx } from '@sk-web-gui/react';
import { useUiStore } from '@stores/index';
import { ChevronsLeft, ChevronsRight, SquareArrowOutUpRight } from 'lucide-react';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { sideNavGroups } from './side-nav-items';
import SideNavLink from './side-nav-link.component';
import { useErrandCounts } from './use-errand-counts';

/** An md Button's inset to its content (2px border + 18px padding - 2px icon offset); change it with the item size. */
const CONTENT_INSET = 'px-18';

const isActivePath = (pathname: string, href?: string) =>
  !!href && (pathname === href || pathname.startsWith(`${href}/`));

const ERRAND_LIST_PATH = '/arenden';

const NEW_ERRAND_PATH = '/registrera';

export default function SideNav() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const open = useUiStore((state) => state.sideNavOpen);
  const toggleSideNav = useUiStore((state) => state.toggleSideNav);
  const counts = useErrandCounts();
  // From the store, since search params would need a Suspense boundary around every page.
  const latestListQuery = useUiStore((state) => state.errandListQuery);
  const currentView = parseErrandListParams(new URLSearchParams(latestListQuery)).view;

  useEffect(() => {
    void useUiStore.persist.rehydrate();
  }, []);

  const newErrandLabel = t('layout:side_nav.new_errand');

  return (
    <nav
      aria-label={t('layout:side_nav.label')}
      className={cx(
        'shrink-0 flex flex-col bg-background-200 pt-48',
        open ? 'w-[32rem] px-6' : 'w-[5.6rem] items-center'
      )}
    >
      {/* A new errand opens in a tab of its own, as in the prototype, so the list or errand at hand stays open. */}
      <div className={cx('mb-40', open && CONTENT_INSET)}>
        <Button.Component
          as={NextLink}
          href={NEW_ERRAND_PATH}
          target="_blank"
          variant="primary"
          rightIcon={open ? <SquareArrowOutUpRight /> : undefined}
          leftIcon={open ? undefined : <SquareArrowOutUpRight />}
          iconButton={!open}
          aria-label={open ? undefined : newErrandLabel}
        >
          {open && newErrandLabel}
        </Button.Component>
      </div>

      <div className="flex flex-col gap-24">
        {sideNavGroups.map((group) => {
          const groupLabel = group.labelKey ? t(`layout:side_nav.${group.labelKey}`) : undefined;
          return (
            <div
              key={group.labelKey ?? group.items[0]?.labelKey}
              className={cx('flex flex-col gap-8', !open && 'items-center')}
            >
              {open && groupLabel && (
                <span aria-hidden className={cx('text-small font-bold', CONTENT_INSET)}>
                  {groupLabel}
                </span>
              )}
              <ul aria-label={groupLabel} className="flex flex-col gap-8">
                {group.items.map(({ view, ...item }) => (
                  <li key={item.labelKey} className="flex flex-col">
                    <SideNavLink
                      item={view ? { ...item, href: errandListHref(latestListQuery, view) } : item}
                      open={open}
                      active={
                        view ? pathname === ERRAND_LIST_PATH && view === currentView : isActivePath(pathname, item.href)
                      }
                      counts={counts}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Sticks to the bottom of the screen on long pages, so the toggle is always in reach. */}
      <div
        className={cx(
          'sticky bottom-0 mt-auto self-stretch flex items-end gap-16 bg-background-200 pt-40 pb-32',
          open ? cx('justify-end', CONTENT_INSET) : 'justify-center'
        )}
      >
        {open && <DeployInfo />}
        <Button
          variant="tertiary"
          iconButton
          leftIcon={open ? <ChevronsLeft /> : <ChevronsRight />}
          aria-label={open ? t('layout:side_nav.collapse') : t('layout:side_nav.expand')}
          aria-expanded={open}
          onClick={toggleSideNav}
        />
      </div>
    </nav>
  );
}
