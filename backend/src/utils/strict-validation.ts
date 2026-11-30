/** Reject anything that is not plainly allowed, so a typo surfaces as a 400 instead of being silently ignored. */
export const STRICT_VALIDATION = { validate: { whitelist: true, forbidNonWhitelisted: true } };
