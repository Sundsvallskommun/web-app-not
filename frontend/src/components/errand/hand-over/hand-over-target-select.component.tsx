'use client';

import { FormControl, FormHelperText, FormLabel, Select } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { HandOverState } from './use-hand-over';

interface HandOverTargetSelectProps {
  handover: HandOverState;
  /** Whether a namespace the errand was handed over to before can be chosen again; an uppdrag cannot. */
  allowEarlier: boolean;
}

/** "Verksamhet": the namespace to hand the errand over to. */
const HandOverTargetSelect = ({ handover, allowEarlier }: HandOverTargetSelectProps) => {
  const { t } = useTranslation();
  const { targets } = handover;

  /** A namespace sent to before, when it cannot be chosen again, says so. */
  const optionText = (namespace: string, displayName: string) => {
    const earlier = allowEarlier ? undefined : handover.earlierFor(namespace);
    if (!earlier) return displayName;
    const errandNumber = earlier.relatedErrand?.errandNumber;
    return errandNumber ?
        t('supporterrand:hand_over.sent_before_with_number', { target: displayName, errandNumber })
      : t('supporterrand:hand_over.sent_before', { target: displayName });
  };

  return (
    <FormControl id="hand-over-target" className="w-full" required>
      <FormLabel>{t('supporterrand:hand_over.target')}</FormLabel>
      <Select
        className="w-full"
        value={handover.namespace}
        disabled={targets.state !== 'loaded' || targets.value.length === 0}
        onChange={(event) => {
          handover.chooseNamespace(event.target.value);
        }}
      >
        <Select.Option value="">{t('supporterrand:hand_over.choose_target')}</Select.Option>
        {targets.state === 'loaded' ?
          targets.value.map((target) => (
            <Select.Option
              key={target.namespace}
              value={target.namespace}
              disabled={!allowEarlier && !!handover.earlierFor(target.namespace)}
            >
              {optionText(target.namespace, target.displayName)}
            </Select.Option>
          ))
        : null}
      </Select>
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
