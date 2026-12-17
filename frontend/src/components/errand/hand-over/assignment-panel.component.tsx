'use client';

import {
  Button,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  Textarea,
  useSnackbar,
} from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useId, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from '../save/stored-errand';
import SidePanel from '../shared/side-panel.component';
import { Notice } from './hand-over-layout.component';
import HandOverRegistration from './hand-over-registration.component';
import HandOverTargetSelect from './hand-over-target-select.component';
import { useHandOver } from './use-hand-over';

// Kept in step with the backend's SupportHandoverInput (backend/src/dtos/supportmanagement/support-handover.input.ts).
const TITLE_MAX_LENGTH = 255;

interface AssignmentPanelProps {
  errand: StoredErrand;
  /** Called once the uppdrag is sent, so the list of uppdrag can show it. */
  onSent: () => void;
  onClose: () => void;
}

/**
 * "Skicka uppdrag till verksamhet": hands the errand over to another namespace, which makes an errand of its own from
 * it, while the errand stays open here with its status. The handler names and describes what the verksamhet should do,
 * and may choose the new errand's categorization and contact reason, and whether the attachments go with it. A namespace
 * gets one errand per errand, so one already sent to cannot be chosen again.
 */
const AssignmentPanel = ({ errand, onSent, onClose }: AssignmentPanelProps) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const id = useId();
  const handover = useHandOver(errand, { closeErrand: false });
  const { isDirty } = useFormState<ErrandFormValues>();
  const saving = useErrandStore((store) => store.pendingSaves > 0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [shareAttachments, setShareAttachments] = useState(true);

  const ready = handover.preview?.state === 'loaded' && !!title.trim() && !isDirty && !saving;

  const onSend = async () => {
    const handed = await handover.handOver({ shareAttachments, title, description });
    if (handed.outcome !== 'done') return;
    toast({
      status: 'success',
      message: t('supporterrand:assignment.sent', {
        target: handover.targetName(handed.result.namespace),
        errandNumber: handed.result.errandNumber,
      }),
    });
    onSent();
    onClose();
  };

  return (
    <SidePanel
      label={t('supporterrand:assignment.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={handover.sending}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            color="vattjom"
            onClick={() => void onSend()}
            disabled={!ready}
            loading={handover.sending}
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

      <HandOverTargetSelect handover={handover} allowEarlier={false} />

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

      <HandOverRegistration handover={handover} />

      <FormControl id={`${id}-attachments`} className="w-full">
        <Checkbox
          checked={shareAttachments}
          onChange={(event) => {
            setShareAttachments(event.target.checked);
          }}
        >
          {t('supporterrand:assignment.share_attachments')}
        </Checkbox>
        <FormHelperText>{t('supporterrand:assignment.share_attachments_hint')}</FormHelperText>
      </FormControl>

      {handover.failed ?
        <Notice type="error">{t('supporterrand:assignment.failed')}</Notice>
      : null}
    </SidePanel>
  );
};

export default AssignmentPanel;
