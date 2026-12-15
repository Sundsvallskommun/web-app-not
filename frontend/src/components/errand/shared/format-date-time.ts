import dayjs from 'dayjs';

/** When a note or message was written, as the activity tab shows it: "9 dec 2026, 08.47". */
export const formatDateTime = (dateTime: string): string => dayjs(dateTime).format('D MMM YYYY, HH.mm');
