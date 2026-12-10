'use client';

import { useTranslation } from 'react-i18next';

import FilterMenu from '../../errand-list/filter-menu.component';
import { FilterOption } from '../../errand-list/use-filter-options';
import { AttachmentFilter } from './attachment-helpers';

interface AttachmentFiltersProps {
  filter: AttachmentFilter;
  /** Every channel an attachment can come through. */
  channelOptions: FilterOption[];
  /** Every purpose, deprecated ones too, and "no purpose". */
  purposeOptions: FilterOption[];
  onChange: (filter: AttachmentFilter) => void;
}

/** The menu's name, with how many of its options are chosen. */
const withCount = (label: string, chosen: string[]) =>
  chosen.length > 0 ? `${label} (${String(chosen.length)})` : label;

/** Filters the list of all attachments by the channel they came through and what they are for. */
const AttachmentFilters = ({ filter, channelOptions, purposeOptions, onChange }: AttachmentFiltersProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-12">
      <FilterMenu
        label={withCount(t('supporterrand:attachments.source_label'), filter.channels)}
        options={channelOptions}
        selected={filter.channels}
        onChange={(channels) => {
          onChange({ ...filter, channels });
        }}
      />
      <FilterMenu
        label={withCount(t('supporterrand:attachments.purpose'), filter.purposes)}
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
