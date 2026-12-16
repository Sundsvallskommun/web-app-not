'use client';

import FilterMenu from '@components/filter-menu/filter-menu.component';
import { SupportCommunicationCommunicationTypeEnum } from '@data-contracts/backend/data-contracts';
import { Button, Pagination, Spinner } from '@sk-web-gui/react';
import { useErrandStore, useMessagesStore } from '@stores/index';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { MessageDraft, replyRecipient, replySubject } from './messages/message-helpers';
import MessagePanel from './messages/message-panel.component';
import MessageThreadItem from './messages/message-thread-item.component';
import { MessageThread, partyName, senderShortName, toThreads } from './messages/message-threads';
import NewMessageModal from './messages/new-message-modal.component';
import { useMessageActions } from './messages/use-message-actions';

const PAGE_SIZE = 10;

/** "Meddelande": the errand's emails, SMS and web messages in threads, the latest activity first. */
const ActivityMessages = () => {
  const { t } = useTranslation();
  const errandId = useErrandStore((store) => store.errand?.id) ?? '';
  const errandStatus = useErrandStore((store) => store.errand?.status);
  const stakeholders = useErrandStore((store) => store.errand?.stakeholders) ?? [];
  const messagesState = useMessagesStore((store) => store.messages);
  const actions = useMessageActions(errandId);
  const [shownTypes, setShownTypes] = useState<string[]>([]);
  const [shownParties, setShownParties] = useState<string[]>([]);
  const [openThreadId, setOpenThreadId] = useState<string>();
  const [composing, setComposing] = useState(false);
  const [page, setPage] = useState(1);

  const editable = !!errandId && !isClosedErrand(errandStatus);
  const threads = messagesState.status === 'loaded' ? toThreads(messagesState.messages) : [];
  const nameOf = (address: string) => partyName(stakeholders, address);
  const partiesOf = (thread: MessageThread) => [...new Set(thread.counterparts.map(nameOf))];
  const allParties = [...new Set(threads.flatMap(partiesOf))].sort((first, second) => first.localeCompare(second));
  const shown = threads.filter(
    (thread) =>
      (shownTypes.length === 0 || shownTypes.includes(thread.type)) &&
      (shownParties.length === 0 || partiesOf(thread).some((party) => shownParties.includes(party)))
  );
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  // A smaller list, after a filter, must not leave the list on a page that is gone.
  const activePage = Math.min(page, pages);
  const pageThreads = shown.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  // Found again on every render, so the panel shows the thread as read last, a reply sent included.
  const openThread = threads.find(({ id }) => id === openThreadId);

  const open = (thread: MessageThread) => {
    setOpenThreadId(thread.id);
    if (thread.unread > 0) void actions.markRead(thread);
  };

  const sendNew = async (draft: MessageDraft, files: File[]): Promise<string[]> => {
    const failed = await actions.send(draft, files);
    if (failed.length === 0) {
      setComposing(false);
      setPage(1); // the latest first, so the message sent is on the first page
    }
    return failed;
  };

  const replyTo = (thread: MessageThread) => {
    const answered = thread.latest;
    const recipient = replyRecipient(answered);
    if (
      !editable ||
      thread.type !== SupportCommunicationCommunicationTypeEnum.EMAIL ||
      !recipient ||
      !answered.communicationID
    )
      return undefined;
    return {
      recipientName: nameOf(recipient),
      sending: actions.sending,
      onSend: async (body: string) => {
        const failed = await actions.send(
          { type: 'EMAIL', recipients: [recipient], subject: replySubject(thread.subject), body },
          [],
          answered.communicationID
        );
        return failed.length === 0;
      },
    };
  };

  const listContent = () => {
    if (messagesState.status === 'loading')
      return <Spinner className="my-16" aria-label={t('supporterrand:messages.loading')} />;
    if (messagesState.status === 'failed')
      return <p className="my-16 text-error-text-primary">{t('supporterrand:messages.load_failed')}</p>;
    if (shown.length === 0)
      return <p className="my-16 italic text-dark-secondary">{t('supporterrand:messages.empty')}</p>;
    return (
      <>
        <ul aria-label={t('supporterrand:activity.tabs.messages')} className="list-none m-0 p-0">
          {pageThreads.map((thread) => (
            <MessageThreadItem
              key={thread.id}
              thread={thread}
              parties={partiesOf(thread).join(', ')}
              latestSender={senderShortName(stakeholders, thread.latest)}
              onOpen={open}
            />
          ))}
        </ul>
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
      </>
    );
  };

  return (
    <div className="flex flex-col pt-16">
      <div className="flex items-center gap-16 pb-12 border-b-1 border-divider">
        <FilterMenu
          label={t('supporterrand:messages.channel')}
          options={Object.values(SupportCommunicationCommunicationTypeEnum)
            .filter((type) => threads.some((thread) => thread.type === type))
            .map((type) => ({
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
          <Button
            className="ml-auto"
            size="md"
            variant="secondary"
            leftIcon={<Plus />}
            onClick={() => {
              setComposing(true);
            }}
          >
            {t('supporterrand:messages.new_title')}
          </Button>
        : null}
      </div>
      {listContent()}
      {openThread ?
        <MessagePanel
          thread={openThread}
          parties={partiesOf(openThread).join(', ')}
          nameOf={nameOf}
          onDownload={actions.download}
          reply={replyTo(openThread)}
          onClose={() => {
            setOpenThreadId(undefined);
          }}
        />
      : null}
      {composing ?
        <NewMessageModal
          sending={actions.sending}
          onSend={sendNew}
          onClose={() => {
            setComposing(false);
          }}
        />
      : null}
    </div>
  );
};

export default ActivityMessages;
