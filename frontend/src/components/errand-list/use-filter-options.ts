'use client';

import { SupportErrandPriorityEnum, SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { useMetadataStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { CHANNELS } from '../../config/supportmanagement';
import { ListFilterKey } from './errand-filters';

export interface FilterOption {
  value: string;
  label: string;
}

const PRIORITIES = [SupportErrandPriorityEnum.HIGH, SupportErrandPriorityEnum.MEDIUM, SupportErrandPriorityEnum.LOW];

const byLabel = (first: FilterOption, second: FilterOption) => first.label.localeCompare(second.label, 'sv');

const errandTypesIn = (labels: SupportMetadataLabel[] = []): FilterOption[] =>
  labels.flatMap(({ classification, resourcePath, resourceName, displayName, labels: children }) => [
    ...(classification === 'CATEGORY' && resourcePath ?
      [{ value: resourcePath, label: displayName ?? resourceName }]
    : []),
    ...errandTypesIn(children),
  ]);

/** What each filter can be set to. Deprecated values are kept, since old errands may have them. */
export const useFilterOptions = (
  adminNames: ReadonlyMap<string, string> | undefined
): Record<ListFilterKey, FilterOption[]> => {
  const { t } = useTranslation();
  const metadata = useMetadataStore((state) => state.supportMetadata);

  return {
    status: [...(metadata?.statuses ?? [])]
      .sort((first, second) => (first.sortOrder ?? 0) - (second.sortOrder ?? 0))
      .map(({ name, displayName }) => ({ value: name, label: displayName ?? name })),
    type: errandTypesIn(metadata?.labels?.labelStructure).sort(byLabel),
    priority: PRIORITIES.map((value) => ({ value, label: t(`supporterrand:priority.${value}`) })),
    channel: CHANNELS.map((value) => ({ value, label: t(`supporterrand:channel.${value}`) })).sort(byLabel),
    assignee: [...(adminNames ?? [])].map(([value, label]) => ({ value, label })).sort(byLabel),
  };
};
