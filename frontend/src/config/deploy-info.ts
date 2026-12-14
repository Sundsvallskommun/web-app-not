/**
 * Which build is running, shown in the side nav where the useDeployInfo flag is on (test), so testers can see
 * when the app was last deployed and from what.
 *
 * next.config.js sets NEXT_PUBLIC_DEPLOY_* when it builds: the commit and branch from the DEPLOY_COMMIT and
 * DEPLOY_BRANCH build args the deploy pipeline passes to the Dockerfile, or from git for a local build, and the
 * build time. Unlike the values in .env-cicd these are real values inlined by the build, not placeholders: an
 * image is built for one commit. A Docker build without the build args (the CI container check) has no deploy
 * info.
 */
export interface DeployInfo {
  commit: string;
  /** Empty when the pipeline did not pass a branch. */
  branch: string;
  /** ISO 8601, UTC. The image is built as part of each deploy, so this is when it was deployed. */
  builtAt: string;
}

interface DeployInfoEnv {
  commit: string | undefined;
  branch: string | undefined;
  builtAt: string | undefined;
}

const REPOSITORY_URL = 'https://github.com/Sundsvallskommun/web-app-not';

export const commitUrl = (commit: string) => `${REPOSITORY_URL}/commit/${commit}`;

export const parseDeployInfo = ({ commit, branch, builtAt }: DeployInfoEnv): DeployInfo | null =>
  commit && builtAt ? { commit, branch: branch ?? '', builtAt } : null;

export const envDeployInfo = (): DeployInfo | null =>
  parseDeployInfo({
    commit: process.env.NEXT_PUBLIC_DEPLOY_COMMIT,
    branch: process.env.NEXT_PUBLIC_DEPLOY_BRANCH,
    builtAt: process.env.NEXT_PUBLIC_DEPLOY_BUILT_AT,
  });

// A fixed time zone, so the server render and the browser agree on the text.
const deployTimeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** The app's date-time format, YYYY-MM-DD, HH.mm, in Swedish time. */
export const formatDeployTime = (builtAt: string) => {
  const parts = Object.fromEntries(
    deployTimeFormat.formatToParts(new Date(builtAt)).map(({ type, value }) => [type, value])
  );
  return `${parts.year ?? ''}-${parts.month ?? ''}-${parts.day ?? ''}, ${parts.hour ?? ''}.${parts.minute ?? ''}`;
};
