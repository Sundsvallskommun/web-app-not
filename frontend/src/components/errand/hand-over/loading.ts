/** Something read from the backend: on its way, failed, or there. */
export type Loading<T> = { state: 'loading' } | { state: 'failed' } | { state: 'loaded'; value: T };
