'use client';

import { SupportErrand } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminNames } from '../admins/use-admin-names';
import ErrandPriority from '../errand/header/errand-priority.component';
import ErrandStatusLabel from '../errand/header/errand-status-label.component';
import { ErrandSortKey } from './errand-list-params';

interface ErrandColumn {
  labelKey: string;
  /** Left out when SupportManagement can't sort by the column. */
  sortKey?: ErrandSortKey;
  render: (errand: SupportErrand) => ReactNode;
}

const formatTime = (time?: string) => (time ? dayjs(time).format('YYYY-MM-DD, HH.mm') : '');

// TODO: Förvaltning (Figma) is not shown yet: NOT has no such label; waiting for UX.
export const useErrandColumns = (adminNames: ReadonlyMap<string, string> | undefined): ErrandColumn[] => {
  const { t } = useTranslation();

  return [
    {
      labelKey: 'status',
      sortKey: 'status',
      render: ({ status }) => status && <ErrandStatusLabel status={status} />,
    },
    { labelKey: 'errand_number', sortKey: 'errandNumber', render: ({ errandNumber }) => errandNumber },
    {
      // Not sortable: an errand has several labels, and SupportManagement sorts one row per label,
      // so errands would be repeated on some pages and missing from others.
      labelKey: 'errand_type',
      render: ({ labels }) => labels?.find(({ classification }) => classification === 'CATEGORY')?.displayName,
    },
    { labelKey: 'created', sortKey: 'created', render: ({ created }) => formatTime(created) },
    { labelKey: 'touched', sortKey: 'touched', render: ({ touched }) => formatTime(touched) },
    {
      labelKey: 'priority',
      sortKey: 'priority',
      render: ({ priority }) => priority && <ErrandPriority priority={priority} />,
    },
    {
      labelKey: 'channel',
      sortKey: 'channel',
      render: ({ channel }) => channel && t(`supporterrand:channel.${channel}`, { defaultValue: channel }),
    },
    {
      // Sorted by username: SupportManagement doesn't know the names.
      labelKey: 'assignee',
      sortKey: 'assignedUserId',
      // Empty until the names are fetched, so the usernames don't flash by.
      render: ({ assignedUserId }) =>
        assignedUserId && adminNames && (adminNames.get(assignedUserId) ?? assignedUserId),
    },
  ];
};
