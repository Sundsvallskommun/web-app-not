'use client';

import { useTranslation } from 'react-i18next';

import { ErrandFilters, LIST_FILTER_KEYS, ListFilterKey } from './errand-filters';
import FilterDates from './filter-dates.component';
import FilterMenu from './filter-menu.component';
import { FilterOption } from './use-filter-options';

interface ErrandFilterMenusProps {
  filters: ErrandFilters;
  options: Record<ListFilterKey, FilterOption[]>;
  /** The filter the view sets itself. */
  hidden?: ListFilterKey;
  onChange: (filters: ErrandFilters) => void;
}

const FILTER_LABEL_KEYS: Record<ListFilterKey, string> = {
  status: 'errands:column.status',
  type: 'errands:column.errand_type',
  priority: 'errands:column.priority',
  channel: 'errands:column.channel',
  assignee: 'errands:column.assignee',
};

const ErrandFilterMenus = ({ filters, options, hidden, onChange }: ErrandFilterMenusProps) => {
  const { t } = useTranslation();
  return (
    <>
      {LIST_FILTER_KEYS.filter((key) => key !== hidden).map((key) => (
        <FilterMenu
          key={key}
          label={t(FILTER_LABEL_KEYS[key])}
          options={options[key]}
          selected={filters[key]}
          searchable={key === 'assignee'}
          onChange={(selected) => {
            onChange({ ...filters, [key]: selected });
          }}
        />
      ))}
      <FilterDates
        from={filters.from}
        to={filters.to}
        onChange={(from, to) => {
          onChange({ ...filters, from, to });
        }}
      />
    </>
  );
};

export default ErrandFilterMenus;
