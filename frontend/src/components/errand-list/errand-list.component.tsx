'use client';

import { Alert, Spinner } from '@sk-web-gui/react';
import { useUiStore } from '@stores/index';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdminNames } from '../admins/use-admin-names';
import ErrandFilterChips from './errand-filter-chips.component';
import ErrandFilterMenus from './errand-filter-menus.component';
import { ErrandFilters, hasFilters } from './errand-filters';
import { ErrandListParams, ErrandSortKey, parseErrandListParams, toErrandListQuery } from './errand-list-params';
import ErrandSearch from './errand-search.component';
import ErrandTable from './errand-table.component';
import ErrandTableFooter from './errand-table-footer.component';
import { useErrandList } from './use-errand-list';
import { useFilterOptions } from './use-filter-options';

interface ErrandListProps {
  title: string;
  /** Leave out to list every status. Must be a stable reference. */
  statuses?: string[];
}

/** Next follows the change without asking the server for the page again, so quick clicks in the filters all count. */
const replaceQuery = (query: string) => {
  globalThis.history.replaceState(null, '', `?${query}`);
};

/** A list of errands. Page, size, sort and filters live in the URL, so going back from an errand returns to the same place. */
const ErrandList = ({ title, statuses }: ErrandListProps) => {
  const { t } = useTranslation();
  const params = parseErrandListParams(useSearchParams());
  const { page, size, sortKey, direction, filters } = params;
  const adminNames = useAdminNames();
  const filterOptions = useFilterOptions(adminNames);
  const search = useUiStore((state) => state.errandSearch);
  const setSearch = useUiStore((state) => state.setErrandSearch);
  const { status, result } = useErrandList(statuses, search, params);
  const errands = result?.content ?? [];
  const totalPages = result?.totalPages ?? 0;

  const showList = (next: ErrandListParams) => {
    replaceQuery(toErrandListQuery(next));
  };

  const isBeyondLastPage = status === 'loaded' && totalPages > 0 && page > totalPages;
  const lastPageQuery = toErrandListQuery({ ...params, page: totalPages });
  useEffect(() => {
    if (isBeyondLastPage) replaceQuery(lastPageQuery);
  }, [isBeyondLastPage, lastPageQuery]);

  const handleSearch = (nextSearch: string) => {
    if (nextSearch === search) return;
    setSearch(nextSearch);
    showList({ ...params, page: 1 });
  };

  const handleFilter = (nextFilters: ErrandFilters) => {
    showList({ ...params, page: 1, filters: nextFilters });
  };

  const handleSort = (nextSortKey: ErrandSortKey) => {
    const nextDirection = nextSortKey === sortKey && direction === 'asc' ? 'desc' : 'asc';
    showList({ ...params, page: 1, sortKey: nextSortKey, direction: nextDirection });
  };

  const spinner = <Spinner size={6} aria-label={t('errands:loading')} />;

  return (
    <div className="flex flex-col gap-24" aria-busy={status === 'loading'}>
      <h1 className="text-h1-md mb-0">{title}</h1>
      <div className="flex flex-wrap items-center gap-16 min-h-40">
        <ErrandSearch search={search} onSearch={handleSearch} />
        <ErrandFilterMenus
          filters={filters}
          options={filterOptions}
          hideStatus={statuses !== undefined}
          onChange={handleFilter}
        />
      </div>
      <ErrandFilterChips filters={filters} options={filterOptions} onChange={handleFilter} />
      {status === 'failed' && (
        <Alert type="error">
          <Alert.Content>
            <Alert.Content.Title>{t('errands:error')}</Alert.Content.Title>
          </Alert.Content>
        </Alert>
      )}
      <output>
        {result && <span>{t('errands:shown', { shown: errands.length, total: result.totalElements ?? 0 })}</span>}
      </output>
      {status === 'loaded' && totalPages === 0 && (
        <p>{t(search || hasFilters(filters) ? 'errands:no_match' : 'errands:empty')}</p>
      )}
      {status === 'loading' && errands.length === 0 && <output className="flex justify-center">{spinner}</output>}
      {errands.length > 0 && (
        // As a flex item, Table gets a gap above its footer.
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
                  showList({ ...params, page: nextPage });
                }}
                onSizeChange={(nextSize) => {
                  showList({ ...params, page: 1, size: nextSize });
                }}
              />
            }
          />
          {status === 'loading' && (
            <output className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {/* Stays in view when the table is taller than the window. */}
              <span className="sticky top-1/2 bottom-1/2">{spinner}</span>
            </output>
          )}
        </div>
      )}
    </div>
  );
};

export default ErrandList;
