import { Link } from '@sk-web-gui/react';
import { useFeatureFlagStore } from '@stores/feature-flag-store';
import { useTranslation } from 'react-i18next';

import { commitUrl, envDeployInfo, formatDeployTime } from '../../config/deploy-info';

const SHORT_COMMIT_LENGTH = 7;

export default function DeployInfo() {
  const { t } = useTranslation();
  const enabled = useFeatureFlagStore((state) => state.flags.useDeployInfo);
  const info = envDeployInfo();

  if (!enabled || !info) return null;

  return (
    <dl
      aria-label={t('layout:deploy_info.label')}
      className="mr-auto min-w-0 m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 text-small text-dark-secondary"
    >
      <dt>{t('layout:deploy_info.deployed')}</dt>
      <dd className="m-0">
        <time dateTime={info.builtAt}>{formatDeployTime(info.builtAt)}</time>
      </dd>
      {info.branch && (
        <>
          <dt>{t('layout:deploy_info.branch')}</dt>
          <dd className="m-0 truncate" title={info.branch}>
            {info.branch}
          </dd>
        </>
      )}
      <dt>{t('layout:deploy_info.commit')}</dt>
      <dd className="m-0">
        <Link href={commitUrl(info.commit)} external>
          {info.commit.slice(0, SHORT_COMMIT_LENGTH)}
        </Link>
      </dd>
    </dl>
  );
}
