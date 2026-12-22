'use client';

import { SupportHandoverTarget } from '@data-contracts/backend/data-contracts';
import { FormControl, FormHelperText, FormLabel, Select, Spinner } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { Loading } from './loading';

interface HandOverTargetSelectProps {
  targets: Loading<SupportHandoverTarget[]>;
  value: string;
  onChange: (namespace: string) => void;
}

/** "Verksamhet": the namespace to hand the errand over or send the uppdrag to. */
const HandOverTargetSelect = ({ targets, value, onChange }: HandOverTargetSelectProps) => {
  const { t } = useTranslation();

  return (
    <FormControl id="hand-over-target" className="w-full" required>
      <FormLabel>{t('supporterrand:hand_over.target')}</FormLabel>
      <Select
        className="w-full"
        value={value}
        disabled={targets.state !== 'loaded' || targets.value.length === 0}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        <Select.Option value="">{t('supporterrand:hand_over.choose_target')}</Select.Option>
        {targets.state === 'loaded' ?
          targets.value.map((target) => (
            <Select.Option key={target.namespace} value={target.namespace}>
              {target.displayName}
            </Select.Option>
          ))
        : null}
      </Select>
      {targets.state === 'loading' ?
        // Spinner renders a div, which may not sit in FormHelperText's p.
        <div className="flex items-center gap-8">
          <Spinner size={2} aria-hidden />
          <FormHelperText>{t('supporterrand:hand_over.loading_targets')}</FormHelperText>
        </div>
      : null}
      {targets.state === 'loaded' && targets.value.length === 0 ?
        <FormHelperText>{t('supporterrand:hand_over.no_targets')}</FormHelperText>
      : null}
      {targets.state === 'failed' ?
        <FormHelperText>{t('supporterrand:hand_over.targets_failed')}</FormHelperText>
      : null}
    </FormControl>
  );
};

export default HandOverTargetSelect;
