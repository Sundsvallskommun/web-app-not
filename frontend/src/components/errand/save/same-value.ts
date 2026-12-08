/** Whether two form values are the same, as after a save the field still holds what was sent. */
export const sameValue = (first: unknown, second: unknown): boolean => JSON.stringify(first) === JSON.stringify(second);
