'use client';

import { Checkbox, PopupMenu, SearchField } from '@sk-web-gui/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FilterOption } from './use-filter-options';

interface FilterMenuProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  /** For long lists. */
  searchable?: boolean;
}

const FilterMenu = ({ label, options, selected, onChange, searchable }: FilterMenuProps) => {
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
