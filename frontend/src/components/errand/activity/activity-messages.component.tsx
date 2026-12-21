'use client';

import FilterMenu from '@components/filter-menu/filter-menu.component';
import { SupportCommunicationCommunicationTypeEnum as MessageType } from '@data-contracts/backend/data-contracts';
import { Button, Pagination, PopupMenu, Spinner } from '@sk-web-gui/react';
import { useErrandStore, useMessagesStore } from '@stores/index';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { useAdmins } from '../../admins/use-admins';
import { withThreadQuote } from './messages/email-quote';
import { newMessageTypes, ownerPartyIds, reachesEService, reachesMinaSidor } from './messages/message-channels';
import {
  MessageDraft,
  NEW_MESSAGE_ICON,
  NewMessageType,
  replyRecipient,
  replySubject,
} from './messages/message-helpers';
import MessagePanel from './messages/message-panel.component';
import MessageThreadItem from './messages/message-thread-item.component';
import {
  MessageThread,
  MINA_SIDOR,
  partyName,
  RELATED_ERRAND,
  senderShortName,
  THREAD_TYPES,
  toThreads,
} from './messages/message-threads';
import NewMessageModal from './messages/new-message-modal.component';
import { useMessageActions } from './messages/use-message-actions';
import { useMessageableErrands } from './messages/use-messageable-errands';

const PAGE_SIZE = 10;

interface ThreadReply {
  recipientName: string;
  note?: string;
  send: (body: string) => ReturnType<ReturnType<typeof useMessageActions>['send']>;
}

/** "Meddelande": the errand's emails, SMS, web messages and messages on Mina sidor in threads, the latest activity first. */
const ActivityMessages = () => {
  const { t } = useTranslation();
  const errand = useErrandStore((store) => store.errand);
  const errandId = errand?.id ?? '';
  const stakeholders = errand?.stakeholders ?? [];
  const messagesState = useMessagesStore((store) => store.messages);
  const actions = useMessageActions(errandId);
  const admins = useAdmins();
  const relatedErrands = useMessageableErrands(
    errand?.id,
    messagesState.status === 'loaded' ? messagesState.conversations : []
  );
  const [shownTypes, setShownTypes] = useState<string[]>([]);
  const [shownParties, setShownParties] = useState<string[]>([]);
  const [openThreadId, setOpenThreadId] = useState<string>();
  /** The channel of the new message being written. */
  const [composing, setComposing] = useState<NewMessageType>();
  const newMessageButton = useRef<HTMLButtonElement>(null);
  const wasComposing = useRef(false);
  // The menu keeps focus on the item chosen, so the button gets it back once the dialog has closed.
  useEffect(() => {
    if (wasComposing.current && !composing) newMessageButton.current?.focus();
    wasComposing.current = !!composing;
  }, [composing]);
  const [page, setPage] = useState(1);

  const editable = !!errand && !!errandId && !isClosedErrand(errand.status);
  const channels = errand ? newMessageTypes(errand, relatedErrands.length > 0) : [];
  // A related errand is set apart from the channels to the customer.
  const channelGroups = [
    channels.filter((type) => type !== RELATED_ERRAND),
    channels.filter((type) => type === RELATED_ERRAND),
  ].filter((group) => group.length > 0);
  const threads =
    messagesState.status === 'loaded' ?
      toThreads(messagesState.messages, messagesState.conversations, ownerPartyIds(stakeholders))
    : [];
  const conversations = messagesState.status === 'loaded' ? messagesState.conversations : [];
  const writers = Object.fromEntries(conversations.flatMap((conversation) => Object.entries(conversation.writers)));
  const handlers = Object.fromEntries(conversations.flatMap((conversation) => Object.entries(conversation.handlers)));
  /**
   * A stakeholder by name; a person on Mina sidor by the name found, never by party id; another handler by the name
   * found, else by their name among the admins; else the address.
   */
  const nameOf = (address: string) => {
    const name = partyName(stakeholders, address);
    if (name !== address) return name;
    const writer = writers[address];
    if (writer !== undefined) return writer === '' ? t('supporterrand:messages.unknown') : writer;
    return handlers[address] ?? admins?.find(({ username }) => username === address)?.displayName ?? address;
  };
  const partiesOf = (thread: MessageThread) => [...new Set(thread.counterparts.map(nameOf))];
  const allParties = [...new Set(threads.flatMap(partiesOf))].sort((first, second) => first.localeCompare(second));
  const shown = threads.filter(
    (thread) =>
      (shownTypes.length === 0 || shownTypes.includes(thread.type)) &&
      (shownParties.length === 0 || partiesOf(thread).some((party) => shownParties.includes(party)))
  );
  // Those with a related errand in a list of their own, shown whole: an errand has few.
  const external = shown.filter(({ type }) => type !== RELATED_ERRAND);
  const internal = shown.filter(({ type }) => type === RELATED_ERRAND);
  const pages = Math.max(1, Math.ceil(external.length / PAGE_SIZE));
  // A smaller list, after a filter, must not leave the list on a page that is gone.
  const activePage = Math.min(page, pages);
  const pageThreads = external.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  // Found again on every render, so the panel shows the thread as read last, a reply sent included.
  const openThread = threads.find(({ id }) => id === openThreadId);

  const open = (thread: MessageThread) => {
    setOpenThreadId(thread.id);
    if (thread.unread > 0) void actions.markRead(thread);
  };

  const sendNew = async (draft: MessageDraft, files: File[]) => {
    const outcome = await actions.send(draft, files);
    if (outcome.sent) {
      setComposing(undefined);
      setPage(1); // the latest first, so the message sent is on the first page
    }
    return outcome;
  };

  /** An email is answered to whom it came from or went to, in its thread, with the thread quoted below. */
  const emailReply = (thread: MessageThread): ThreadReply | undefined => {
    const answered = thread.latest;
    const recipient = replyRecipient(answered);
    if (!recipient || !answered.communicationID) return undefined;
    return {
      recipientName: nameOf(recipient),
      note: t('supporterrand:messages.reply_quote_note'),
      send: (body: string) => {
        const { text, html } = withThreadQuote(body, thread.messages);
        return actions.send(
          { type: 'EMAIL', recipients: [recipient], subject: replySubject(thread.subject), body: text, htmlBody: html },
          [],
          answered.communicationID
        );
      },
    };
  };

  /**
   * A web message is answered to the e-service, one on Mina sidor in its conversation, where they still reach; one
   * from a related errand in its conversation, to that errand.
   */
  const channelReply = (thread: MessageThread): ThreadReply | undefined => {
    if (!errand) return undefined;
    if (thread.type === RELATED_ERRAND && thread.conversationId)
      return {
        recipientName: thread.subject ?? t('supporterrand:messages.type.RELATED_ERRAND'),
        send: (body: string) =>
          actions.send({ type: 'RELATED_ERRAND', recipients: [], subject: '', body }, [], thread.conversationId),
      };
    const recipientName = partiesOf(thread).join(', ') || t(`supporterrand:messages.type.${thread.type}`);
    if (thread.type === MessageType.WEB_MESSAGE && reachesEService(errand))
      return {
        recipientName,
        send: (body: string) => actions.send({ type: 'WEB_MESSAGE', recipients: [], subject: '', body }),
      };
    if (thread.type === MINA_SIDOR && thread.conversationId && reachesMinaSidor(errand))
      return {
        recipientName,
        send: (body: string) =>
          actions.send({ type: 'MINA_SIDOR', recipients: [], subject: '', body }, [], thread.conversationId),
      };
    return undefined;
  };

  const replyTo = (thread: MessageThread) => {
    if (!editable || thread.type === MessageType.SMS) return undefined;
    const reply = thread.type === MessageType.EMAIL ? emailReply(thread) : channelReply(thread);
    if (!reply) return undefined;
    return {
      recipientName: reply.recipientName,
      note: reply.note,
      sending: actions.sending,
      onSend: async (body: string) => (await reply.send(body)).sent,
    };
  };

  const listContent = () => {
    if (messagesState.status === 'loading')
      return <Spinner className="my-16" aria-label={t('supporterrand:messages.loading')} />;
    if (messagesState.status === 'failed')
      return <p className="my-16 text-error-text-primary">{t('supporterrand:messages.load_failed')}</p>;
    if (shown.length === 0)
      return <p className="my-16 italic text-dark-secondary">{t('supporterrand:messages.empty')}</p>;
    /** "Externt" or "Internt": a heading and the threads under it, left out when there are none. */
    const threadList = (title: string, listed: MessageThread[]) =>
      listed.length > 0 ?
        <section className="mt-24">
          <h3 className="text-label-medium m-0 pb-8 border-b-1 border-divider">{title}</h3>
          <ul aria-label={title} className="list-none m-0 p-0">
            {listed.map((thread) => (
              <MessageThreadItem
                key={thread.id}
                thread={thread}
                parties={partiesOf(thread).join(', ')}
                latestSender={senderShortName(stakeholders, thread.latest, nameOf)}
                onOpen={open}
              />
            ))}
          </ul>
        </section>
      : null;
    return (
      <>
        {threadList(t('supporterrand:messages.external'), pageThreads)}
        {pages > 1 ?
          <Pagination
            className="mt-16"
            showFirst
            showLast
            pagesBefore={1}
            pagesAfter={1}
            showConstantPages
            fitContainer
            pages={pages}
            activePage={activePage}
            changePage={setPage}
          />
        : null}
        {threadList(t('supporterrand:messages.internal'), internal)}
      </>
    );
  };

  return (
    <div className="flex flex-col pt-16">
      <div className="flex items-center gap-16 pb-12">
        <FilterMenu
          label={t('supporterrand:messages.channel')}
          options={THREAD_TYPES.filter((type) => threads.some((thread) => thread.type === type)).map((type) => ({
            value: type,
            label: t(`supporterrand:messages.type.${type}`),
          }))}
          emptyLabel={t('supporterrand:messages.no_channels')}
          selected={shownTypes}
          onChange={(types) => {
            setShownTypes(types);
            setPage(1);
          }}
        />
        <FilterMenu
          label={t('supporterrand:messages.party')}
          options={allParties.map((party) => ({ value: party, label: party }))}
          emptyLabel={t('supporterrand:messages.no_parties')}
          selected={shownParties}
          onChange={(parties) => {
            setShownParties(parties);
            setPage(1);
          }}
        />
        {editable ?
          // PopupMenu has no wrapper of its own; the panel is placed against the nearest positioned ancestor.
          <div className="relative ml-auto">
            <PopupMenu position="under" align="end">
              <PopupMenu.Button ref={newMessageButton} size="md" variant="secondary" rightIcon={<ChevronDown />}>
                {t('supporterrand:messages.new_title')}
              </PopupMenu.Button>
              <PopupMenu.Panel>
                {/* Keyed by the channels: the menu keeps the items it had when it mounted, and the uppdrag come later. */}
                <PopupMenu.Items key={channels.join()}>
                  {channelGroups.map((group) => (
                    <PopupMenu.Group key={group.join()}>
                      {group.map((type) => {
                        const Icon = NEW_MESSAGE_ICON[type];
                        return (
                          <PopupMenu.Item key={type}>
                            <Button
                              leftIcon={<Icon aria-hidden />}
                              onClick={() => {
                                setComposing(type);
                              }}
                            >
                              {t(`supporterrand:messages.via.${type}`)}
                            </Button>
                          </PopupMenu.Item>
                        );
                      })}
                    </PopupMenu.Group>
                  ))}
                </PopupMenu.Items>
              </PopupMenu.Panel>
            </PopupMenu>
          </div>
        : null}
      </div>
      {listContent()}
      {openThread ?
        <MessagePanel
          thread={openThread}
          parties={partiesOf(openThread).join(', ')}
          nameOf={nameOf}
          onDownload={(message, attachment) => {
            actions.download(openThread, message, attachment);
          }}
          reply={replyTo(openThread)}
          onClose={() => {
            setOpenThreadId(undefined);
          }}
        />
      : null}
      {composing ?
        <NewMessageModal
          type={composing}
          relatedErrands={relatedErrands}
          sending={actions.sending}
          onSend={sendNew}
          onClose={() => {
            setComposing(undefined);
          }}
        />
      : null}
    </div>
  );
};

export default ActivityMessages;
