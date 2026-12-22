'use client';

import {
  SupportRequestInput,
  SupportRequestResult,
  SupportRequestTarget,
  SupportRequestTargetSystemEnum,
} from '@data-contracts/backend/data-contracts';
import { getSupportRequestTargets, sendSupportRequest } from '@services/supportmanagement/support-request-service';
import { Button, FormControl, FormHelperText, FormLabel, Input, Textarea, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { randomUuid } from '@utils/random-uuid';
import { useEffect, useId, useRef, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAttachments } from '../attachments/use-attachments';
import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from '../save/stored-errand';
import { isConflict } from '../save/use-save-errand';
import SidePanel from '../shared/side-panel.component';
import AssignmentContents from './assignment-contents.component';
import ContactReasonSelect from './contact-reason-select.component';
import { Notice } from './hand-over-layout.component';
import HandOverMessage from './hand-over-message.component';
import HandOverTargetSelect from './hand-over-target-select.component';
import { Loading } from './loading';

// Kept in step with the backend's SupportRequestInput (backend/src/dtos/supportmanagement/support-request.input.ts).
const TITLE_MAX_LENGTH = 255;

interface AssignmentPanelProps {
  errand: StoredErrand;
  /** Called once the uppdrag is sent, so the list of uppdrag can show it. */
  onSent: () => void;
  onClose: () => void;
}

/**
 * What did not go with a sent uppdrag, as translation keys. The backend has logged each; the handler is told so they can
 * finish it by hand.
 */
const missingParts = (result: SupportRequestResult, message: string): string[] => [
  ...(result.relationId ? [] : ['supporterrand:assignment.missing_relation']),
  ...(result.failedAttachmentIds.length > 0 ? ['supporterrand:assignment.missing_attachments'] : []),
  ...(message && !result.messageSent ? ['supporterrand:assignment.missing_message'] : []),
];

/**
 * "Skicka uppdrag till verksamhet": sends a support request, an errand of the verksamhet's own made from the handler's
 * choices, while the errand stays open here with its status. The handler names and describes what the verksamhet should
 * do, chooses which stakeholders and attachments go with it and whether its places do, may choose a contact reason and write a message to the
 * receiving handler. The verksamhet's categorization is fixed ("Förfrågan från NOT"), so only those that have it are
 * offered. Any number of uppdrag may go to the same verksamhet.
 *
 * A Casedata verksamhet (MEX) takes only the title and description for now: stakeholders, places, attachments and the
 * message come in later steps. Those fields stay in view, locked, and a notice names the gaps.
 */
const AssignmentPanel = ({ errand, onSent, onClose }: AssignmentPanelProps) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const id = useId();
  const [targets, setTargets] = useState<Loading<SupportRequestTarget[]>>({ state: 'loading' });
  const [namespace, setNamespace] = useState('');
  const [contactReason, setContactReason] = useState('');
  const [message, setMessage] = useState('');
  const { state: attachments } = useAttachments(errand.id);
  const { isDirty } = useFormState<ErrandFormValues>();
  const saving = useErrandStore((store) => store.pendingSaves > 0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [stakeholderKeys, setStakeholderKeys] = useState<string[]>([]);
  const [includePlaces, setIncludePlaces] = useState(false);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  // One key per request while the panel is open: a retry of the same request finishes the errand a lost answer left
  // behind, while a changed request is a new uppdrag with a key of its own.
  const idempotencyKeys = useRef(new Map<string, string>());

  useEffect(() => {
    getSupportRequestTargets().then(
      (value) => {
        setTargets({ state: 'loaded', value });
      },
      () => {
        setTargets({ state: 'failed' });
      }
    );
  }, []);

  const loadedTargets = targets.state === 'loaded' ? targets.value : [];
  const target = loadedTargets.find((candidate) => candidate.namespace === namespace);
  const toCasedata = target?.system === SupportRequestTargetSystemEnum.CASE_DATA;
  const ready = !!target && !!title.trim() && !isDirty && !saving && !sending;

  const chooseNamespace = (chosen: string) => {
    setNamespace(chosen);
    setContactReason('');
    setFailed(false);
  };

  const onSend = async () => {
    const trimmedMessage = toCasedata ? '' : message.trim();
    const input: SupportRequestInput =
      toCasedata ?
        {
          targetNamespace: namespace,
          title: title.trim(),
          ...(description.trim() && { description: description.trim() }),
          stakeholderKeys: [],
          includePlaces: false,
          attachmentIds: [],
        }
      : {
          targetNamespace: namespace,
          title: title.trim(),
          ...(description.trim() && { description: description.trim() }),
          ...(contactReason && { contactReason }),
          stakeholderKeys: [...stakeholderKeys].sort(),
          includePlaces: includePlaces && (errand.places?.length ?? 0) > 0,
          attachmentIds,
          ...(trimmedMessage && { message: trimmedMessage }),
        };
    const request = JSON.stringify(input);
    const key = idempotencyKeys.current.get(request) ?? randomUuid();
    idempotencyKeys.current.set(request, key);
    setSending(true);
    setFailed(false);
    try {
      const result = await sendSupportRequest(errand.id, input, key, errand.version);
      const sent = t(
        result.errandNumber ? 'supporterrand:assignment.sent' : 'supporterrand:assignment.sent_without_number',
        {
          target: target?.displayName ?? result.namespace,
          errandNumber: result.errandNumber,
        }
      );
      const missing = missingParts(result, trimmedMessage);
      toast(
        missing.length === 0 ?
          { status: 'success', message: sent }
          // Stays until closed: the handler has something left to do.
        : {
            status: 'warning',
            message: [sent, ...missing.map((part) => t(part))].join(' '),
            duration: null,
            closeable: true,
          }
      );
      if (result.relationId) useErrandStore.getState().relationsChanged();
      onSent();
      onClose();
    } catch (error) {
      // The stakeholders were chosen from the errand as read; the view asks the handler to read it again.
      if (isConflict(error)) {
        useErrandStore.getState().markStale();
        onClose();
        return;
      }
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <SidePanel
      label={t('supporterrand:assignment.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            color="vattjom"
            onClick={() => void onSend()}
            disabled={!ready}
            loading={sending}
            loadingText={t('supporterrand:assignment.sending')}
          >
            {t('supporterrand:assignment.submit')}
          </Button>
        </>
      }
    >
      <Notice type="info">{t('supporterrand:assignment.info')}</Notice>
      {isDirty ?
        <Notice type="warning">{t('supporterrand:hand_over.unsaved')}</Notice>
      : null}

      <HandOverTargetSelect targets={targets} value={namespace} onChange={chooseNamespace} />

      {toCasedata ?
        <Notice type="warning">{t('supporterrand:assignment.casedata_gaps', { target: target.displayName })}</Notice>
      : null}

      <FormControl id={`${id}-title`} className="w-full" required>
        <FormLabel>{t('supporterrand:assignment.title_label')}</FormLabel>
        <Input
          className="w-full"
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          placeholder={t('supporterrand:assignment.title_placeholder')}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
      </FormControl>

      <FormControl id={`${id}-description`} className="w-full">
        <FormLabel>{t('supporterrand:assignment.description')}</FormLabel>
        <Textarea
          className="w-full"
          rows={4}
          value={description}
          placeholder={t('supporterrand:assignment.description_placeholder')}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
        <FormHelperText>{t('supporterrand:assignment.description_hint')}</FormHelperText>
      </FormControl>

      {/* Casedata cannot take these yet: shown locked, the notice above says why, rather than hidden. */}
      <fieldset disabled={toCasedata} className="contents">
        <ContactReasonSelect reasons={target?.contactReasons ?? []} value={contactReason} onChange={setContactReason} />

        <AssignmentContents
          stakeholders={errand.stakeholders ?? []}
          stakeholderKeys={stakeholderKeys}
          onStakeholdersChange={setStakeholderKeys}
          places={errand.places ?? []}
          includePlaces={includePlaces}
          onIncludePlacesChange={setIncludePlaces}
          attachments={attachments}
          attachmentIds={attachmentIds}
          onAttachmentsChange={setAttachmentIds}
        />

        <HandOverMessage value={message} onChange={setMessage} />
      </fieldset>

      {failed ?
        <Notice type="error">{t('supporterrand:assignment.failed')}</Notice>
      : null}
    </SidePanel>
  );
};

export default AssignmentPanel;
