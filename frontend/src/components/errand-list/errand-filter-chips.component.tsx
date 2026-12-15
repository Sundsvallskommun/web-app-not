'use client';

import { FilterOption } from '@components/filter-menu/filter-menu.component';
import { Button, Chip } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { ErrandFilters, LIST_FILTER_KEYS, ListFilterKey, NO_FILTERS } from './errand-filters';

interface ErrandFilterChipsProps {
  filters: ErrandFilters;
  options: Record<ListFilterKey, FilterOption[]>;
  onChange: (filters: ErrandFilters) => void;
}

/** The filters in use, each removable. Takes up its space without any too, so the list doesn't move. */
const ErrandFilterChips = ({ filters, options, onChange }: ErrandFilterChipsProps) => {
  const { t } = useTranslation();
  const { from, to } = filters;

  const chips = LIST_FILTER_KEYS.flatMap((key) =>
    filters[key].map((value) => ({
      id: `${key}-${value}`,
      label: options[key].find((option) => option.value === value)?.label ?? value,
      without: { ...filters, [key]: filters[key].filter((current) => current !== value) },
    }))
  );
  if (from)
    chips.push({ id: 'from', label: t('errands:filter.from_date', { date: from }), without: { ...filters, from: '' } });
  if (to) chips.push({ id: 'to', label: t('errands:filter.to_date', { date: to }), without: { ...filters, to: '' } });

  return (
    <div className="flex flex-wrap items-center gap-8 min-h-34">
      {chips.map(({ id, label, without }) => (
        <Chip
          key={id}
          type="button"
          aria-label={t('errands:filter.remove', { filter: label })}
          onClick={() => {
            onChange(without);
          }}
        >
          {label}
        </Chip>
      ))}
      {chips.length > 0 && (
        <Button
          variant="tertiary"
          showBackground={false}
          size="sm"
          onClick={() => {
            onChange(NO_FILTERS);
          }}
        >
          {t('errands:filter.clear')}
        </Button>
      )}
    </div>
  );
};

export default ErrandFilterChips;
