'use client';

import { SegmentedControl } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import FilterMenu from '../../errand-list/filter-menu.component';
import { FilterOption } from '../../errand-list/use-filter-options';
import { AttachmentFilter } from './attachment-helpers';

/** The sources to choose between, in the prototype's order. */
const SOURCES: AttachmentFilter['source'][] = ['all', 'customer', 'internal'];

interface AttachmentFiltersProps {
  filter: AttachmentFilter;
  /** Every purpose, deprecated ones too, and "no purpose". */
  purposeOptions: FilterOption[];
  onChange: (filter: AttachmentFilter) => void;
}

/** Filters the list of all attachments by where they came from and what they are for. */
const AttachmentFilters = ({ filter, purposeOptions, onChange }: AttachmentFiltersProps) => {
  const { t } = useTranslation();
  const purposeLabel = t('supporterrand:attachments.purpose');
  return (
    <div className="flex flex-wrap items-center gap-12">
      <SegmentedControl
        aria-label={t('supporterrand:attachments.source_label')}
        value={[SOURCES.indexOf(filter.source)]}
        onChange={([index]) => {
          const source = index === undefined ? undefined : SOURCES[index];
          if (source) onChange({ ...filter, source });
        }}
      >
        {SOURCES.map((source) => (
          <SegmentedControl.Item key={source}>
            <button type="button">{t(`supporterrand:attachments.source_filter.${source}`)}</button>
          </SegmentedControl.Item>
        ))}
      </SegmentedControl>
      <FilterMenu
        label={filter.purposes.length > 0 ? `${purposeLabel} (${String(filter.purposes.length)})` : purposeLabel}
        options={purposeOptions}
        selected={filter.purposes}
        onChange={(purposes) => {
          onChange({ ...filter, purposes });
        }}
      />
    </div>
  );
};

export default AttachmentFilters;
