'use client';

import { replaceCategorization } from '@services/supportmanagement/label-tree';
import { useMetadataStore } from '@stores/index';
import { useController } from 'react-hook-form';

import { ErrandFormValues } from '../../form/errand-form-values';
import LabelTreePicker from './label-tree-picker.component';

/** "Ärendetyp": the errand's categorization, picked from the namespace's label tree. */
const ErrandTypeField = ({ disabled }: { disabled?: boolean }) => {
  const { field } = useController<ErrandFormValues, 'labels'>({ name: 'labels' });
  const tree = useMetadataStore((store) => store.supportMetadata?.labels?.labelStructure);
  if (!tree) return null;
  return (
    <LabelTreePicker
      tree={tree}
      value={field.value}
      disabled={disabled}
      onChange={(path) => {
        field.onChange(replaceCategorization(tree, field.value, path));
      }}
    />
  );
};

export default ErrandTypeField;
