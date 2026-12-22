/* eslint-disable @typescript-eslint/no-require-imports */
const { execFileSync } = require('node:child_process');
const envalid = require('envalid');

const gitValue = (args) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

envalid.cleanEnv(process.env, {
  NEXT_PUBLIC_APP_NAME: envalid.str(),
  NEXT_PUBLIC_API_URL: envalid.str(),
});

module.exports = {
  env: {
    NEXT_PUBLIC_DEPLOY_COMMIT: process.env.NEXT_PUBLIC_DEPLOY_COMMIT || gitValue(['rev-parse', 'HEAD']),
    NEXT_PUBLIC_DEPLOY_BRANCH: process.env.NEXT_PUBLIC_DEPLOY_BRANCH || gitValue(['rev-parse', '--abbrev-ref', 'HEAD']),
    NEXT_PUBLIC_DEPLOY_BUILT_AT: new Date().toISOString(),
  },
  allowedDevOrigins: ['dev.test'],
  // `next dev` otherwise writes frontend/AGENTS.md when an AI agent runs it, as the e2e suite does. The repo's own
  // AGENTS.md is where agents are told how to work here.
  agentRules: false,
  output: 'standalone',
  images: {
    // The image optimizer (/_next/image) has unpatched RCE/SSRF advisories in Next 16.2.x
    // (GHSA-2xp9, GHSA-2464, GHSA-cjq9; fixed in >=16.4.1). Nothing here uses next/image, so
    // disable it. Re-enable once Next can be upgraded.
    unoptimized: true,
    remotePatterns: process.env.DOMAIN_NAME ? [{ protocol: 'https', hostname: process.env.DOMAIN_NAME }] : [],
    formats: ['image/avif', 'image/webp'],
  },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  // The e2e suite builds into its own folder, so it can run next to a `next dev` on the default one.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    optimizePackageImports: ['@sk-web-gui/core', '@sk-web-gui/react', 'lodash', 'dayjs'],
  },
  turbopack: {
    root: __dirname,
  },
  async rewrites() {
    return [{ source: '/napi/:path*', destination: '/api/:path*' }];
  },
};
