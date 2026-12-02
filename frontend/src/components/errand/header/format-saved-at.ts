import dayjs from 'dayjs';

/** When the errand was last saved: the time today, the date and time on earlier days. */
export const formatSavedAt = (savedAt: string, now = dayjs()): string => {
  const saved = dayjs(savedAt);
  return saved.isSame(now, 'day') ? saved.format('HH.mm') : saved.format('YYYY-MM-DD HH.mm');
};
