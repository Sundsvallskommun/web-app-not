import { SHORT_TEXT_MAX_LENGTH } from '@/dtos/supportmanagement/support-message.input';

/**
 * SupportManagement's email reader files a reply on the errand whose number follows the subject's first `#`, up to the
 * next space; without one it makes a new errand. So the number goes first, unless the subject (a reply's "Sv: …") already
 * leads with it. Cut to the length SupportManagement keeps.
 */
export const errandSubject = (subject: string, errandNumber: string | undefined): string => {
  if (!errandNumber) {
    return subject;
  }
  const tag = `#${errandNumber}`;
  const firstHash = subject.indexOf('#');
  const afterTag = subject.charAt(firstHash + tag.length);
  if (firstHash !== -1 && subject.startsWith(tag, firstHash) && (afterTag === '' || afterTag === ' ')) {
    return subject;
  }
  return `Ärende ${tag} – ${subject}`.slice(0, SHORT_TEXT_MAX_LENGTH);
};
