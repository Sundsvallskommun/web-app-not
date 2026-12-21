'use client';

import { useAdminNames } from '@components/admins/use-admin-names';
import ErrandCard from '@components/errand/errand-card.component';
import { ErrandSortKey } from '@components/errand-list/errand-list-params';
import ErrandTable from '@components/errand-list/errand-table.component';
import ErrandTableFooter from '@components/errand-list/errand-table-footer.component';
import { useErrandList } from '@components/errand-list/use-errand-list';
import { Alert, Badge, Spinner, Tabs } from '@sk-web-gui/react';
import { useUserStore } from '@stores/index';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  MY_ERRAND_TABS,
  myErrandsListParams,
  MyErrandsParams,
  parseMyErrandsParams,
  toMyErrandsQuery,
} from './my-errands-params';
import { useMyErrandCounts } from './use-my-errand-counts';

/** As in the errand list: Next follows the change without asking the server for the page again. */
const replaceQuery = (query: string) => {
  globalThis.history.replaceState(null, '', `?${query}`);
};

/**
 * The errands assigned to me, one tab per status group. Tab, page and sorting are copied to the URL, so going back from
 * an errand returns to the same place, but held here: the URL follows a moment late, and a tab read from it would
 * leave the tab Tabs has already switched to empty for that moment.
 */
const MyErrands = () => {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const [params, setParams] = useState(() => parseMyErrandsParams(searchParams));
  const { tab, page, size, sortKey, direction } = params;
  const username = useUserStore((state) => state.user.username);
  const adminNames = useAdminNames();
  const counts = useMyErrandCounts(username);
  const { status, result } = useErrandList('', myErrandsListParams(params, username), username !== '');
  const errands = result?.content ?? [];
  const totalPages = result?.totalPages ?? 0;
  const title = t('dashboard:my_errands.title');

  const show = (next: MyErrandsParams) => {
    setParams(next);
  };

  // A page kept in the URL can be past the last one once errands have left the tab, e.g. after going back from one.
  // Set while rendering, as React allows: from an effect, it could land after a newer choice and undo it.
  if (status === 'loaded' && totalPages > 0 && page > totalPages) {
    setParams({ ...params, page: totalPages });
  }

  // Written only once it changes, so opening the page leaves its URL as it was.
  const query = toMyErrandsQuery(params);
  const writtenQuery = useRef(query);
  useEffect(() => {
    if (query === writtenQuery.current) return;
    writtenQuery.current = query;
    replaceQuery(query);
  }, [query]);

  const handleSort = (nextSortKey: ErrandSortKey) => {
    const nextDirection = nextSortKey === sortKey && direction === 'asc' ? 'desc' : 'asc';
    show({ ...params, page: 1, sortKey: nextSortKey, direction: nextDirection });
  };

  const spinner = <Spinner size={6} aria-label={t('errands:loading')} />;

  const list = (
    <div className="flex flex-col gap-24 pt-24" aria-busy={status === 'loading'}>
      {status === 'failed' && (
        <Alert type="error">
          <Alert.Content>
            <Alert.Content.Title>{t('errands:error')}</Alert.Content.Title>
          </Alert.Content>
        </Alert>
      )}
      {status === 'loaded' && totalPages === 0 && <p className="m-0">{t('errands:empty')}</p>}
      {status === 'loading' && errands.length === 0 && <output className="flex justify-center">{spinner}</output>}
      {errands.length > 0 && (
        <div className="relative">
          <ErrandTable
            label={title}
            errands={errands}
            adminNames={adminNames}
            sortKey={sortKey}
            direction={direction}
            onSort={handleSort}
            footer={
              <ErrandTableFooter
                page={page}
                size={size}
                totalPages={totalPages}
                onPageChange={(nextPage) => {
                  show({ ...params, page: nextPage });
                }}
                onSizeChange={(nextSize) => {
                  show({ ...params, page: 1, size: nextSize });
                }}
              />
            }
          />
          {status === 'loading' && (
            <output className="absolute inset-0 flex items-center justify-center pointer-events-none">{spinner}</output>
          )}
        </div>
      )}
    </div>
  );

  return (
    <ErrandCard title={title}>
      <Tabs
        current={MY_ERRAND_TABS.indexOf(tab)}
        onTabChange={(index) => {
          const nextTab = MY_ERRAND_TABS[index];
          if (nextTab && nextTab !== tab) show({ ...params, tab: nextTab, page: 1 });
        }}
      >
        {MY_ERRAND_TABS.map((key) => (
          <Tabs.Item key={key}>
            <Tabs.Button>
              <span className="flex items-center gap-8">
                {t(`dashboard:my_errands.tabs.${key}`)}
                {counts[key] !== undefined && <Badge size="sm" color="tertiary" inverted counter={counts[key]} />}
              </span>
            </Tabs.Button>
            <Tabs.Content>{key === tab && list}</Tabs.Content>
          </Tabs.Item>
        ))}
      </Tabs>
    </ErrandCard>
  );
};

export default MyErrands;
