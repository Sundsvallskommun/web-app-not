'use client';

import { useTranslation } from 'react-i18next';

import { formatDateTime } from '../../shared/format-date-time';
import { CHANNEL_ICON, messageText } from './message-helpers';
import { MessageThread } from './message-threads';

interface MessageThreadItemProps {
  thread: MessageThread;
  /** The other side's names, or their addresses when not known. */
  parties: string;
  /** Who wrote the latest message, when it was received. */
  latestSender?: string;
  onOpen: (thread: MessageThread) => void;
}

/** One thread in the list: channel, subject, parties, how many messages and files, and the latest message. */
const MessageThreadItem = ({ thread, parties, latestSender, onOpen }: MessageThreadItemProps) => {
  const { t } = useTranslation();
  const channel = t(`supporterrand:messages.type.${thread.type}`);
  const title = thread.subject ?? channel;
  const unread = thread.unread > 0;
  const Icon = CHANNEL_ICON[thread.type];
  const facts = [
    parties,
    t('supporterrand:messages.count', { count: thread.messages.length }),
    thread.attachments > 0 ? t('supporterrand:messages.attachment_count', { count: thread.attachments }) : '',
  ].filter(Boolean);
  const preview = messageText(thread.latest);

  return (
    <li className="border-b-1 border-divider last:border-b-0">
      <button
        type="button"
        className="flex gap-16 w-full py-16 px-8 text-left hover:bg-background-color-mixin-1 focus-visible:outline-2"
        onClick={() => {
          onOpen(thread);
        }}
      >
        <Icon aria-hidden className="shrink-0 mt-2" size={20} />
        <span className="flex flex-col gap-4 min-w-0 grow">
          <span className="flex items-baseline gap-8">
            <span className={unread ? 'font-bold' : undefined}>{title}</span>
            {unread ?
              <span className="sr-only">{t('supporterrand:messages.unread', { count: thread.unread })}</span>
            : null}
            <span className="text-small text-dark-secondary">{channel}</span>
            {thread.latest.sent ?
              <span className="ml-auto shrink-0 text-small text-dark-secondary">
                {formatDateTime(thread.latest.sent)}
              </span>
            : null}
          </span>
          <span className="text-small text-dark-secondary">{facts.join(' · ')}</span>
          <span className="text-small line-clamp-1 max-w-[80ch]">
            {latestSender ? `${latestSender}: ${preview}` : preview}
          </span>
        </span>
      </button>
    </li>
  );
};

export default MessageThreadItem;
