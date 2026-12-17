'use client';

import { SupportHandoverPreview, SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { findLabelPath } from '@services/supportmanagement/label-tree';
import { FormControl, FormHelperText, FormLabel, Icon, Select } from '@sk-web-gui/react';
import { Sparkles, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import LabelTreePicker from '../../details/errand-type/label-tree-picker.component';

interface HandOverCategorizationProps {
  preview: SupportHandoverPreview;
  path: SupportMetadataLabel[];
  onChange: (path: SupportMetadataLabel[]) => void;
}

/** The nearest label that is picked, if the handler picked one of them. */
const pickedNearest = (preview: SupportHandoverPreview, path: SupportMetadataLabel[]) =>
  preview.nearestLabels.find((nearest) => nearest.id === path.at(-1)?.id);

/**
 * The categorization of the new errand, in the receiving namespace's label tree. What matches the errand's own is picked
 * already; when nothing does, the nearest labels are offered first. Picking is optional: SupportManagement takes an
 * errand without.
 */
const HandOverCategorization = ({ preview, path, onChange }: HandOverCategorizationProps) => {
  const { t } = useTranslation();
  const nearestId = useId();
  const suggestionPicked = !!preview.suggestedLabel && path.at(-1)?.id === preview.suggestedLabel.id;

  if (preview.labelTree.length === 0) {
    return <p className="m-0">{t('supporterrand:hand_over.no_categorization')}</p>;
  }

  return (
    <div className="flex flex-col gap-16">
      {preview.nearestLabels.length > 0 ?
        <FormControl id={nearestId} className="w-full">
          <p className="m-0 flex items-start gap-8 text-warning-text-primary">
            <Icon icon={<TriangleAlert />} size={20} aria-hidden />
            {t('supporterrand:hand_over.no_match')}
          </p>
          <FormLabel>{t('supporterrand:hand_over.nearest')}</FormLabel>
          <Select
            className="w-full"
            value={pickedNearest(preview, path)?.id ?? ''}
            onChange={(event) => {
              onChange(findLabelPath(preview.labelTree, event.target.value));
            }}
          >
            <Select.Option value="">{t('supporterrand:hand_over.choose_nearest')}</Select.Option>
            {preview.nearestLabels.map((nearest) => (
              <Select.Option key={nearest.id} value={nearest.id}>
                {nearest.displayNames.join(' › ')}
              </Select.Option>
            ))}
          </Select>
        </FormControl>
      : null}
      <LabelTreePicker tree={preview.labelTree} value={path} onChange={onChange} />
      {suggestionPicked ?
        <FormHelperText className="flex items-center gap-8">
          <Icon icon={<Sparkles />} size={16} aria-hidden />
          {t('supporterrand:hand_over.suggested')}
        </FormHelperText>
      : null}
    </div>
  );
};

export default HandOverCategorization;
