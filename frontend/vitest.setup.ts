// Adds the @testing-library/jest-dom matchers (toBeInTheDocument, …) to Vitest's `expect`.
import '@testing-library/jest-dom/vitest';

import { vi } from 'vitest';

// Real toasts (useSnackbar) mount in their own React root, which Testing Library's cleanup never unmounts,
// and they keep timers running (a 200 ms enter delay, a 5 s auto-close). A toast raised near the end of a test
// file fires those timers after the file's jsdom is torn down, failing the run with "window is not defined"
// depending on timing. Replace it with a spy everywhere; a test that checks a toast mocks it itself.
const toast = vi.hoisted(() => vi.fn());

vi.mock('@sk-web-gui/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sk-web-gui/react')>()),
  useSnackbar: () => toast,
}));
