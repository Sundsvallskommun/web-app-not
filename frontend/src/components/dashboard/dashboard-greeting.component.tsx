'use client';

import { useUserStore } from '@stores/index';
import dayjs from 'dayjs';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { dashboardDate, partOfDay } from './greeting';

const subscribeToNothing = () => () => undefined;

const DashboardGreeting = () => {
  const { t } = useTranslation();
  const firstName = useUserStore((state) => state.user.firstName);
  // The server's clock may be in another time zone, so the time of day is only read in the browser.
  const inBrowser = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );
  const now = inBrowser ? dayjs() : undefined;

  return (
    <div className="flex flex-col gap-4 min-h-[5.6rem]">
      {now && (
        <>
          {/* Trimmed, so there is no trailing space before the user is known. */}
          <h1 className="text-h2-md mb-0">{t(`dashboard:greeting.${partOfDay(now)}`, { name: firstName }).trim()}</h1>
          <p className="m-0 text-small text-dark-secondary">{dashboardDate(now)}</p>
        </>
      )}
    </div>
  );
};

export default DashboardGreeting;
