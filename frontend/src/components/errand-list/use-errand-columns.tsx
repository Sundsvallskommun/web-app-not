'use client';

import { SupportErrand } from '@data-contracts/backend/data-contracts';
import { useMetadataStore } from '@stores/index';
import dayjs from 'dayjs';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrandSortKey } from './errand-list-params';
import { useAdminNames } from './use-admin-names';

interface ErrandColumn {
  labelKey: string;
  /** Left out when SupportManagement can't sort by the column. */
  sortKey?: ErrandSortKey;
  render: (errand: SupportErrand) => ReactNode;
}

const formatTime = (time?: string) => (time ? dayjs(time).format('YYYY-MM-DD, HH.mm') : '');

// TODO: Förvaltning (Figma) is not shown yet: NOT has no such label; waiting for UX.
export const useErrandColumns = (): ErrandColumn[] => {
  const { t } = useTranslation();
  const adminNames = useAdminNames();
  const statuses = useMetadataStore((store) => store.supportMetadata?.statuses);

  return [
    {
      // TODO: Show as a label once ErrandStatusLabel (errand header) is merged.
      labelKey: 'status',
      sortKey: 'status',
      render: ({ status }) => statuses?.find(({ name }) => name === status)?.displayName ?? status,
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
      // TODO: Show with a dot once ErrandPriority (errand header) is merged.
      labelKey: 'priority',
      sortKey: 'priority',
      render: ({ priority }) => priority && t(`errands:priority.${priority}`),
    },
    {
      labelKey: 'channel',
      sortKey: 'channel',
      render: ({ channel }) => channel && t(`errands:channel.${channel}`, { defaultValue: channel }),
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
