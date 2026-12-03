'use client';

import { Alert, Spinner } from '@sk-web-gui/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrandListParams, ErrandSortKey, parseErrandListParams, toErrandListQuery } from './errand-list-params';
import ErrandTable from './errand-table.component';
import ErrandTableFooter from './errand-table-footer.component';
import { useErrandList } from './use-errand-list';

interface ErrandListProps {
  title: string;
  /** Leave out to list every status. Must be a stable reference. */
  statuses?: string[];
}

/** A list of errands. Page, size and sort live in the URL, so going back from an errand returns to the same place. */
const ErrandList = ({ title, statuses }: ErrandListProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const params = parseErrandListParams(useSearchParams());
  const { page, size, sortKey, direction } = params;
  const { status, result } = useErrandList(statuses, params);
  const errands = result?.content ?? [];
  const totalPages = result?.totalPages ?? 0;

  const showList = useCallback(
    (next: ErrandListParams) => {
      router.replace(`${pathname}?${toErrandListQuery(next)}`, { scroll: false });
    },
    [router, pathname]
  );

  const isBeyondLastPage = status === 'loaded' && totalPages > 0 && page > totalPages;
  useEffect(() => {
    if (isBeyondLastPage) showList({ page: totalPages, size, sortKey, direction });
  }, [isBeyondLastPage, showList, totalPages, size, sortKey, direction]);

  const handleSort = (nextSortKey: ErrandSortKey) => {
    const nextDirection = nextSortKey === sortKey && direction === 'asc' ? 'desc' : 'asc';
    showList({ page: 1, size, sortKey: nextSortKey, direction: nextDirection });
  };

  return (
    <div className="flex flex-col gap-24" aria-busy={status === 'loading'}>
      <h1 className="text-h1-md mb-0">{title}</h1>
      {status === 'failed' && (
        <Alert type="error">
          <Alert.Content>
            <Alert.Content.Title>{t('errands:error')}</Alert.Content.Title>
          </Alert.Content>
        </Alert>
      )}
      <div className="flex items-center gap-12" role="status">
        {result && <span>{t('errands:shown', { shown: errands.length, total: result.totalElements ?? 0 })}</span>}
        {status === 'loading' && <Spinner size={result ? 2 : 8} aria-label={t('errands:loading')} />}
      </div>
      {status === 'loaded' && totalPages === 0 && <p>{t('errands:empty')}</p>}
      {errands.length > 0 && (
        // As a flex item, Table gets a gap above its footer.
        <div>
          <ErrandTable
            label={title}
            errands={errands}
            sortKey={sortKey}
            direction={direction}
            onSort={handleSort}
            footer={
              <ErrandTableFooter
                page={page}
                size={size}
                totalPages={totalPages}
                onPageChange={(nextPage) => {
                  showList({ ...params, page: nextPage });
                }}
                onSizeChange={(nextSize) => {
                  showList({ ...params, page: 1, size: nextSize });
                }}
              />
            }
          />
        </div>
      )}
    </div>
  );
};

export default ErrandList;
