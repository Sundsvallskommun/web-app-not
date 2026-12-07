'use client';

import { SupportErrandLabel } from '@data-contracts/backend/data-contracts';
import { categorizationError, replaceCategorization } from '@services/supportmanagement/label-tree';
import { useErrandStore, useMetadataStore } from '@stores/index';
import { useController, useFormContext } from 'react-hook-form';

import { ErrandFormValues } from '../../form/errand-form-values';
import { relabeling } from '../../save/errand-label-changes';
import { useAutosave } from '../../save/use-autosave';
import LabelTreePicker from './label-tree-picker.component';

/**
 * "Ärendetyp": the errand's categorization, picked from the namespace's label tree. A stored errand saves it as soon
 * as it is picked all the way down; a pick only part of the way waits, quietly, until it is complete or saved by hand.
 */
const ErrandTypeField = ({ disabled }: { disabled?: boolean }) => {
  const tree = useMetadataStore((store) => store.supportMetadata?.labels?.labelStructure);
  const savedLabels = useErrandStore((store) => store.errand?.labels);
  const { trigger } = useFormContext<ErrandFormValues>();
  const errorIn = (labels: SupportErrandLabel[]) => tree && categorizationError(tree, labels, savedLabels ?? []);
  const { field, fieldState } = useController<ErrandFormValues, 'labels'>({
    name: 'labels',
    rules: { validate: (labels) => errorIn(labels) ?? true },
  });
  useAutosave('labels', {
    delay: 0,
    toChanges: relabeling,
    ready: (labels) => !!tree && !errorIn(labels),
  });
  if (!tree) return null;
  return (
    <LabelTreePicker
      tree={tree}
      value={field.value}
      disabled={disabled}
      error={fieldState.error?.message}
      onChange={(path) => {
        field.onChange(replaceCategorization(tree, field.value, path));
        // The form validates on save only, so a shown error is checked again as the handler fixes it.
        if (fieldState.error) void trigger('labels');
      }}
    />
  );
};

export default ErrandTypeField;
