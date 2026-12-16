// The environment the e2e suite boots the Next server with. It mirrors .env-example so envalid
// (next.config.js) is satisfied without a checked-in .env. The backend mock answers on `API_URL`.
export const API_URL = 'http://localhost:3001/api';

export const NEXT_SERVER_ENV = {
  NEXT_PUBLIC_APP_NAME: 'NOT',
  NEXT_PUBLIC_API_URL: API_URL,
  DOMAIN_NAME: 'localhost',
  BASE_PATH: '',
  NEXT_PUBLIC_BASE_PATH: '',
  ADMIN_URL: 'http://localhost:3002/',
  NEXT_PUBLIC_PROTECTED_ROUTES: '',
  HEALTH_AUTH: 'false',
  HEALTH_USERNAME: '',
  HEALTH_PASSWORD: '',
  // Its own build folder, so it can run next to a `next dev` on the default `.next`.
  NEXT_DIST_DIR: '.next-e2e',
};
