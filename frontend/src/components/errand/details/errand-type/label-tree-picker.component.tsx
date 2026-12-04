'use client';

import { SupportErrandLabel, SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { findLabelPath, labelDisplayName, labelLevels, resolveLabelPath } from '@services/supportmanagement/label-tree';
import { useTranslation } from 'react-i18next';

import LabelLevelSelect from './label-level-select.component';

interface LabelTreePickerProps {
  tree: SupportMetadataLabel[];
  /** The errand's labels; the picker shows the deepest of them found in the tree. */
  value: SupportErrandLabel[];
  /** Called with the labels from the top of the tree down to the picked one. */
  onChange: (path: SupportMetadataLabel[]) => void;
  disabled?: boolean;
  /** Why the picked labels cannot be saved: a `CategorizationError`, shown on the level to fix. */
  error?: string;
}

/** Picks a label in a tree of any depth: one select per level, the next one shown once there is something to pick. */
const LabelTreePicker = ({ tree, value, onChange, disabled, error }: LabelTreePickerProps) => {
  const { t } = useTranslation();
  const path = resolveLabelPath(tree, value);
  // What is missing is picked on the next level; a deprecated label is replaced on the last one picked.
  const errorDepth = error === 'incomplete' ? path.length : path.length - 1;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-24">
      {labelLevels(tree, path).map(({ selected, options }, depth) => (
        <LabelLevelSelect
          // A new parent gives new options, so the select starts over.
          key={path[depth - 1]?.id ?? 'top'}
          label={
            options.find(({ classificationDisplayName }) => classificationDisplayName)?.classificationDisplayName ??
            t(`supporterrand:details.${depth === 0 ? 'errand_type' : 'sub_type'}`)
          }
          options={options.flatMap((option) => (option.id ? [{ id: option.id, name: labelDisplayName(option) }] : []))}
          selectedId={selected?.id}
          disabled={disabled}
          error={error && depth === errorDepth ? t(`supporterrand:details.categorization_error.${error}`) : undefined}
          onSelect={(id) => {
            onChange(findLabelPath(tree, id));
          }}
        />
      ))}
    </div>
  );
};

export default LabelTreePicker;
