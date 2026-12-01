export interface ApiResponse<T = unknown> {
  data: T;
  message: string;
  location?: string;
}

/** What ApiService hands back from an upstream call: the envelope plus the upstream's response headers. */
export interface UpstreamResponse<T = unknown> extends ApiResponse<T> {
  /** Lower-cased header names. Optional only so test doubles need not invent headers; ApiService always sets it. */
  headers?: Record<string, string>;
}
