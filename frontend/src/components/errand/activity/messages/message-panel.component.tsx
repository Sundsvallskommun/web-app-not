'use client';

import {
  SupportCommunication,
  SupportCommunicationAttachment,
  SupportCommunicationCommunicationTypeEnum,
  SupportCommunicationDirectionEnum,
} from '@data-contracts/backend/data-contracts';
import { Button, cx, Divider, FormControl, FormHelperText, FormLabel, Textarea } from '@sk-web-gui/react';
import { Paperclip, Send, X } from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDateTime } from '../../shared/format-date-time';
import { quotedEmails, splitOwnQuote, splitQuote } from './email-quote';
import { CHANNEL_ICON, messageText } from './message-helpers';
import { MessageThread } from './message-threads';

interface MessagePanelProps {
  thread: MessageThread;
  /** The other side's names, or their addresses when not known. */
  parties: string;
  /** The name of the stakeholder with the address, or else the address. */
  nameOf: (address: string) => string;
  onDownload: (message: SupportCommunication, attachment: SupportCommunicationAttachment) => void;
  /** Left out where no reply can be written: on a closed errand, to an SMS, and where the channel reaches no one. */
  reply?: {
    recipientName: string; /** Resolves to whether it was sent. */
    onSend: (body: string) => Promise<boolean>;
    sending: boolean;
    /** What the handler should know about what goes along, such as the quoted thread. */
    note?: string;
  };
  onClose: () => void;
}

/** The emails a received one quotes, one under the other, each with its header toned down. */
const QuotedEmails = ({ quote }: { quote: string }) => {
  const emails = useMemo(() => quotedEmails(quote), [quote]);
  return (
    <div className="flex flex-col gap-12">
      {emails.map(({ header, text }, position) => (
        // The quote is fixed, so its emails never move.
        <Fragment key={position}>
          {position > 0 ?
            <Divider />
          : null}
          {header.length > 0 ?
            <p className="m-0 text-small text-dark-secondary break-words">
              {header.map(({ label, value }, line) => (
                <Fragment key={line}>
                  {line > 0 ?
                    <br />
                  : null}
                  {label ?
                    <strong>{label}: </strong>
                  : null}
                  {value}
                </Fragment>
              ))}
            </p>
          : null}
          <p className="m-0 whitespace-pre-wrap break-words">{text}</p>
        </Fragment>
      ))}
    </div>
  );
};

/** One message as a bubble: sent ones to the right, received ones to the left. */
const MessageBubble = ({
  message,
  nameOf,
  onDownload,
}: {
  message: SupportCommunication;
} & Pick<MessagePanelProps, 'nameOf' | 'onDownload'>) => {
  const { t } = useTranslation();
  const sent = message.direction === SupportCommunicationDirectionEnum.OUTBOUND;
  const recipients = [...new Set([message.target, ...(message.recipients ?? [])])].filter(
    (address) => address !== undefined
  );
  // SupportManagement does not say which handler sent a message, so a sent one is headed by whom it went to.
  const author =
    sent ?
      t('supporterrand:messages.to', { recipients: recipients.map(nameOf).join(', ') })
    : nameOf(message.sender ?? '') || t('supporterrand:messages.unknown');
  const attachments = message.communicationAttachments ?? [];
  const isEmail = message.communicationType === SupportCommunicationCommunicationTypeEnum.EMAIL;
  // What a sent email quotes is the thread above it, so it is left out; a received one may quote more than the errand has.
  // Once per message: the panel renders again on every key typed in the reply.
  const { text, quote } = useMemo(() => {
    if (!isEmail) return { text: messageText(message) };
    return sent ? { text: splitOwnQuote(message).text } : splitQuote(message);
  }, [message, isEmail, sent]);
  const [quoteShown, setQuoteShown] = useState(false);

  return (
    <li
      className={cx(
        'flex flex-col gap-8 max-w-[80%] py-12 px-16 rounded-groups',
        sent ? 'self-end bg-vattjom-surface-accent' : 'self-start bg-background-200'
      )}
    >
      <span className="text-small text-dark-secondary">
        {message.sent ? `${author} · ${formatDateTime(message.sent)}` : author}
      </span>
      {/* As text, never as HTML, which could carry scripts or tracking from outside. */}
      <p className="m-0 whitespace-pre-wrap break-words">{text}</p>
      {quote ?
        <>
          <Button
            className="self-start"
            variant="link"
            size="sm"
            aria-expanded={quoteShown}
            onClick={() => {
              setQuoteShown(!quoteShown);
            }}
          >
            {t(quoteShown ? 'supporterrand:messages.hide_quote' : 'supporterrand:messages.show_quote')}
          </Button>
          {quoteShown ?
            <QuotedEmails quote={quote} />
          : null}
        </>
      : null}
      {attachments.length > 0 ?
        <ul aria-label={t('supporterrand:messages.attachments')} className="list-none m-0 p-0 flex flex-col gap-4">
          {attachments.map((attachment) => (
            <li key={attachment.id}>
              <Button
                variant="link"
                size="sm"
                leftIcon={<Paperclip />}
                onClick={() => {
                  onDownload(message, attachment);
                }}
              >
                {attachment.fileName ?? t('supporterrand:attachments.unnamed')}
              </Button>
            </li>
          ))}
        </ul>
      : null}
    </li>
  );
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Makes the panel behave as a modal: the page behind does not scroll, Tab stays within the panel, Escape closes it,
 * and focus goes back to where it was when it closes.
 */
const useModalPanel = (onClose: () => void) => {
  const panelRef = useRef<HTMLDialogElement>(null);
  // Taken while rendering: by the time an effect runs, the close button has taken focus.
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : undefined));

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [opener]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable.at(0);
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return panelRef;
};

/** A thread in a panel at the side: its messages oldest first, their files, and a reply to an email. */
const MessagePanel = ({ thread, parties, nameOf, onDownload, reply, onClose }: MessagePanelProps) => {
  const { t } = useTranslation();
  const titleId = useId();
  const [body, setBody] = useState('');
  const channel = t(`supporterrand:messages.type.${thread.type}`);
  const Icon = CHANNEL_ICON[thread.type];
  const panelRef = useModalPanel(onClose);

  const sendReply = async () => {
    if (!reply || !body.trim()) return;
    if (await reply.onSend(body)) setBody('');
  };

  return (
    <>
      <div className="sk-modal-wrapper" aria-hidden onClick={onClose} />
      {/* Open rather than shown as a modal, as jsdom has no showModal; the browser's dialog styles are reset. */}
      <dialog
        open
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed left-auto right-0 top-0 bottom-0 z-[20] m-0 h-auto max-h-none max-w-none border-0 text-inherit flex flex-col gap-24 w-full md:min-w-[50rem] md:w-[50vw] lg:w-[38vw] py-24 px-40 overflow-auto bg-background-content shadow-100"
        ref={panelRef}
      >
        <header className="flex flex-col gap-16">
          <div className="flex items-center justify-between gap-12">
            <h2 id={titleId} className="m-0 text-h4-sm">
              {thread.subject ?? channel}
            </h2>
            <Button
              iconButton
              variant="tertiary"
              showBackground={false}
              aria-label={t('supporterrand:messages.close')}
              autoFocus
              onClick={onClose}
            >
              <X />
            </Button>
          </div>
          <p className="m-0 flex items-center gap-8 text-small text-dark-secondary">
            <Icon aria-hidden size={16} />
            {parties ? `${channel} · ${parties}` : channel}
          </p>
        </header>
        <ul aria-label={t('supporterrand:messages.thread')} className="list-none m-0 p-0 flex flex-col gap-16">
          {thread.messages.map((message) => (
            <MessageBubble key={message.communicationID} message={message} nameOf={nameOf} onDownload={onDownload} />
          ))}
        </ul>
        {reply ?
          <div className="flex flex-col gap-12">
            <FormControl id={`${titleId}-reply`} className="w-full">
              <FormLabel>{t('supporterrand:messages.reply')}</FormLabel>
              <Textarea
                className="w-full"
                rows={4}
                placeholder={t('supporterrand:messages.reply_placeholder', { name: reply.recipientName })}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                }}
              />
              {reply.note ?
                <FormHelperText>{reply.note}</FormHelperText>
              : null}
            </FormControl>
            <Button
              className="self-start"
              variant="primary"
              color="vattjom"
              leftIcon={<Send />}
              loading={reply.sending}
              loadingText={t('supporterrand:messages.sending')}
              disabled={!body.trim()}
              onClick={() => void sendReply()}
            >
              {t('supporterrand:messages.send')}
            </Button>
          </div>
        : null}
      </dialog>
    </>
  );
};

export default MessagePanel;
