/**
 * Feature flags, set per environment in the frontend env file as NEXT_PUBLIC_USE_* = true | false.
 *
 * Next inlines NEXT_PUBLIC_* at build time, so each variable must be read by its full, literal name.
 * The container image is built against the placeholders in .env-cicd, and entrypoint.sh swaps them for
 * the container's values at startup. A flag whose variable is unset (or anything but "true") is off.
 *
 * To add a flag: read it here, then list it in .env-example, .env-cicd and docker-compose.override.yml.
 */
const featureFlagEnv = {
  useActivityLog: process.env.NEXT_PUBLIC_USE_ACTIVITY_LOG,
  useMap: process.env.NEXT_PUBLIC_USE_MAP,
  /** Shows when and from what the running build was deployed; on in test. See config/deploy-info.ts. */
  useDeployInfo: process.env.NEXT_PUBLIC_USE_DEPLOY_INFO,
};

export type FeatureFlag = keyof typeof featureFlagEnv;
export type FeatureFlags = Record<FeatureFlag, boolean>;

const isOn = (value: string | undefined) => value?.trim().toLowerCase() === 'true';

/**
 * Parses the raw env values into booleans. Done at runtime, over the entries, so the minifier cannot fold a
 * build-time placeholder into a constant `false` before entrypoint.sh has swapped in the real value.
 */
export const parseFeatureFlags = (env: Record<FeatureFlag, string | undefined>): FeatureFlags =>
  // Object.fromEntries loses the key type; every key of `env` is a FeatureFlag by construction.
  Object.fromEntries(Object.entries(env).map(([flag, value]) => [flag, isOn(value)])) as FeatureFlags;

export const envFeatureFlags = (): FeatureFlags => parseFeatureFlags(featureFlagEnv);
