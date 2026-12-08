/** The last save queued; the next one starts when it is done, however it went. */
let tail: Promise<unknown> = Promise.resolve();

/**
 * Runs errand saves one at a time, in the order they were asked for. Two saves sent together would carry the same
 * version, and SupportManagement would refuse the second as stale.
 */
export const enqueueSave = <Result>(save: () => Promise<Result>): Promise<Result> => {
  const run = tail.then(save, save);
  tail = run.catch(() => undefined);
  return run;
};
