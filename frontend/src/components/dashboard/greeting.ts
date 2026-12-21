import { Dayjs } from 'dayjs';
import sv from 'dayjs/locale/sv';

type PartOfDay = 'morning' | 'day' | 'evening';

const DAY_STARTS_AT = 10;
const EVENING_STARTS_AT = 18;

export const partOfDay = (now: Dayjs): PartOfDay => {
  const hour = now.hour();
  if (hour < DAY_STARTS_AT) return 'morning';
  return hour < EVENING_STARTS_AT ? 'day' : 'evening';
};

/**
 * Today as the dashboard shows it, e.g. "Tisdag 8 december". The locale is passed as an object: by name, dayjs falls
 * back to English when the locale was never registered on its instance, as happens in the browser.
 * Lowercased first, as the app capitalises the months.
 */
export const dashboardDate = (now: Dayjs): string => {
  const date = now.locale(sv).format('dddd D MMMM').toLowerCase();
  return `${date.charAt(0).toUpperCase()}${date.slice(1)}`;
};
