'use client';

import {
  SupportHandoverPreview,
  SupportHandoverWarning,
  SupportHandoverWarningTypeEnum,
} from '@data-contracts/backend/data-contracts';
import { Alert } from '@sk-web-gui/react';
import { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

const warningText = (warning: SupportHandoverWarning, t: TFunction): string =>
  warning.type === SupportHandoverWarningTypeEnum.ROLE_NOT_IN_TARGET ?
    t('supporterrand:hand_over.warning.role', { role: warning.value })
  : t('supporterrand:hand_over.warning.parameter', { key: warning.key });

/** What follows the errand to the receiving namespace as it is, and anything that will not. */
const HandOverCopied = ({ preview }: { preview: SupportHandoverPreview }) => {
  const { t } = useTranslation();
  const { copied } = preview;
  const rows: [string, string][] = [
    [t('supporterrand:hand_over.copied.title'), copied.title ?? ''],
    [
      t('supporterrand:hand_over.copied.priority'),
      copied.priority ? t(`supporterrand:priority.${copied.priority}`) : '',
    ],
    [t('supporterrand:hand_over.copied.stakeholders'), String(copied.stakeholderCount)],
    [t('supporterrand:hand_over.copied.attachments'), String(copied.attachmentCount)],
  ];

  return (
    <div className="flex flex-col gap-12">
      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-24 gap-y-4">
        {rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="font-bold">{term}</dt>
            <dd className="m-0">{value}</dd>
          </div>
        ))}
      </dl>
      {preview.warnings.map((warning) => (
        <Alert key={`${warning.type}-${warning.key ?? warning.value ?? ''}`} type="warning">
          <Alert.Icon />
          <Alert.Content>
            <Alert.Content.Description>{warningText(warning, t)}</Alert.Content.Description>
          </Alert.Content>
        </Alert>
      ))}
    </div>
  );
};

export default HandOverCopied;
