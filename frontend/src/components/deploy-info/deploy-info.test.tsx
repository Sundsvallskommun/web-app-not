import { useFeatureFlagStore } from '@stores/feature-flag-store';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import DeployInfo from './deploy-info.component';

const COMMIT = '8247844aa1b2c3d4e5f60718293a4b5c6d7e8f90';

const setFlag = (useDeployInfo: boolean) => {
  useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useDeployInfo });
};

describe('DeployInfo', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_COMMIT', COMMIT);
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_BRANCH', 'develop');
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_BUILT_AT', '2026-12-14T09:03:00Z');
    setFlag(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    useFeatureFlagStore.getState().reset();
  });

  it('shows when and from what the build was deployed', () => {
    render(<DeployInfo />);

    expect(screen.getByText('2026-12-14, 10.03')).toHaveAttribute('dateTime', '2026-12-14T09:03:00Z');
    expect(screen.getByText('develop')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /8247844/ })).toHaveAttribute(
      'href',
      `https://github.com/Sundsvallskommun/web-app-not/commit/${COMMIT}`
    );
  });

  it('leaves out the branch when the pipeline passed none', () => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_BRANCH', '');
    render(<DeployInfo />);

    expect(screen.queryByText('layout:deploy_info.branch')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /8247844/ })).toBeInTheDocument();
  });

  it('shows nothing where the flag is off', () => {
    setFlag(false);
    const { container } = render(<DeployInfo />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing for a build without deploy info', () => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_COMMIT', '');
    const { container } = render(<DeployInfo />);
    expect(container).toBeEmptyDOMElement();
  });
});
