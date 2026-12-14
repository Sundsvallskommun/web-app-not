'use client';

import { FormControl, FormLabel, Select } from '@sk-web-gui/react';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { CHANNELS } from '../../../config/supportmanagement';
import { ErrandFormValues } from '../form/errand-form-values';
import UnsavedMarker from '../form/unsaved-marker.component';
import { useAutosave } from '../save/use-autosave';

/** "Inkom via": the channel the errand came through. A stored errand saves it as soon as it is picked. */
const ChannelField = ({ disabled }: { disabled?: boolean }) => {
  const { t } = useTranslation();
  const {
    field: { value, ...field },
  } = useController<ErrandFormValues, 'channel'>({ name: 'channel' });
  useAutosave('channel', { delay: 0 });

  return (
    <FormControl id="errand-channel" className="w-full" disabled={disabled}>
      <FormLabel className="flex items-center gap-8">
        {t('supporterrand:details.channel')}
        <UnsavedMarker name="channel" />
      </FormLabel>
      <Select className="w-full" value={value} {...field}>
        {/* An errand stored without a channel, or with one NOT does not know, still shows what it has. */}
        {CHANNELS.includes(value) ? null : (
          <Select.Option value={value} disabled>
            {value || t('supporterrand:details.choose_channel')}
          </Select.Option>
        )}
        {CHANNELS.map((channel) => (
          <Select.Option key={channel} value={channel}>
            {t(`supporterrand:channel.${channel}`)}
          </Select.Option>
        ))}
      </Select>
    </FormControl>
  );
};

export default ChannelField;
