'use client';

import { Chip } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface RecipientListProps {
  recipients: string[];
  error?: string;
  onRemove: (recipient: string) => void;
}

/** The recipients added to a new message, each removable, and why the last one couldn't be added. */
const RecipientList = ({ recipients, error, onRemove }: RecipientListProps) => {
  const { t } = useTranslation();
  const none = recipients.length === 0;

  return (
    <div className="flex flex-col gap-8">
      {/* No recipients is said as the filters say they have nothing, not as a heading. */}
      <p className={none ? 'm-0 italic text-dark-secondary' : 'm-0 text-label-medium'}>
        {t('supporterrand:messages.recipients', { count: recipients.length })}
      </p>
      {none ? null : (
        <ul aria-label={t('supporterrand:messages.recipient_list')} className="list-none m-0 p-0 flex flex-wrap gap-8">
          {recipients.map((recipient) => (
            <li key={recipient}>
              <Chip
                aria-label={t('supporterrand:messages.remove_recipient', { recipient })}
                onClick={() => {
                  onRemove(recipient);
                }}
              >
                {recipient}
              </Chip>
            </li>
          ))}
        </ul>
      )}
      {error ?
        <p role="alert" className="m-0 text-small text-error-text-primary">
          {error}
        </p>
      : null}
    </div>
  );
};

export default RecipientList;
