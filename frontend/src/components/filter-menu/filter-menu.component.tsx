'use client';

import { Checkbox, PopupMenu, SearchField } from '@sk-web-gui/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterMenuProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  /** For long lists. */
  searchable?: boolean;
  /** Shown instead of the options when there are none. */
  emptyLabel?: string;
}

const FilterMenu = ({ label, options, selected, onChange, searchable, emptyLabel }: FilterMenuProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const shown = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));

  // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
  return (
    <div className="relative">
      <PopupMenu position="under" align="start">
        <PopupMenu.Button variant="tertiary" showBackground={false} size="sm" rightIcon={<ChevronDown />}>
          {label}
        </PopupMenu.Button>
        <PopupMenu.Panel className="max-h-[70vh] overflow-y-auto">
          {searchable && (
            <SearchField
              size="md"
              value={query}
              aria-label={t('errands:filter.search', { filter: label })}
              placeholder={t('errands:filter.search_placeholder')}
              showSearchButton={false}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              onReset={() => {
                setQuery('');
              }}
            />
          )}
          {emptyLabel && options.length === 0 ?
            <p className="m-0 px-12 py-8 italic text-dark-secondary">{emptyLabel}</p>
          : null}
          {/* PopupMenu only sets up the items it has from the start. */}
          <PopupMenu.Items key={shown.map(({ value }) => value).join()} autoFocus={!searchable}>
            {shown.map(({ value, label: optionLabel }) => (
              <PopupMenu.Item key={value} closeOnClick={false}>
                <Checkbox
                  labelPosition="left"
                  value={value}
                  checked={selected.includes(value)}
                  onChange={(event) => {
                    onChange(
                      event.target.checked ? [...selected, value] : selected.filter((current) => current !== value)
                    );
                  }}
                >
                  {optionLabel}
                </Checkbox>
              </PopupMenu.Item>
            ))}
          </PopupMenu.Items>
        </PopupMenu.Panel>
      </PopupMenu>
    </div>
  );
};

export default FilterMenu;
