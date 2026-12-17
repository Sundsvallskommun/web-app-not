'use client';

import { Button, FormControl, FormHelperText, FormLabel, Modal, Textarea, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';
import { StoredErrand } from '../save/stored-errand';
import HandOverCopied from './hand-over-copied.component';
import { Notice, Section } from './hand-over-layout.component';
import HandOverRegistration from './hand-over-registration.component';
import HandOverTargetSelect from './hand-over-target-select.component';
import { useHandOver } from './use-hand-over';

interface HandOverModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

/**
 * "Överlämna till annan verksamhet" in the Mer menu: hands the errand over to another namespace, which makes an errand of
 * its own from it, and closes it here; it can be reopened. The handler chooses the namespace, and may choose the new
 * errand's categorization and contact reason and write a message to the receiving handler. An errand already handed
 * over to the namespace, as an uppdrag, is not handed over again, only closed.
 */
const HandOverModal = ({ errand, onClose }: HandOverModalProps) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const handover = useHandOver(errand, { closeErrand: true });
  const { isDirty } = useFormState<ErrandFormValues>();
  const saving = useErrandStore((store) => store.pendingSaves > 0);
  const { namespace, preview, targetName } = handover;
  const earlier = handover.earlierFor(namespace);

  const ready = !isDirty && (!!earlier || preview?.state === 'loaded');

  const onHandOver = async () => {
    const handed = await handover.handOver({ shareAttachments: true });
    // A conflict is shown by the view, which offers to reload the errand.
    if (handed.outcome === 'conflict') onClose();
    if (handed.outcome !== 'done') return;
    const { result } = handed;
    const sentMessage = !handover.message.trim() || result.messageSent;
    toast({
      status: sentMessage ? 'success' : 'warning',
      message: t(`supporterrand:hand_over.${sentMessage ? 'done' : 'done_without_message'}`, {
        target: targetName(result.namespace),
        errandNumber: result.errandNumber,
      }),
    });
    onClose();
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:hand_over.title')} className="w-[72rem] max-w-full">
      <Modal.Content className="flex flex-col gap-24">
        <Notice type="info">{t('supporterrand:hand_over.info')}</Notice>
        {isDirty ?
          <Notice type="warning">{t('supporterrand:hand_over.unsaved')}</Notice>
        : null}

        <HandOverTargetSelect handover={handover} allowEarlier />

        {earlier ?
          <Notice type="info">
            {earlier.relatedErrand?.errandNumber ?
              t('supporterrand:hand_over.earlier_with_number', {
                target: targetName(namespace),
                errandNumber: earlier.relatedErrand.errandNumber,
              })
            : t('supporterrand:hand_over.earlier', { target: targetName(namespace) })}
          </Notice>
        : null}

        {earlier ? null : <HandOverRegistration handover={handover} />}

        {!earlier && preview?.state === 'loaded' ?
          <>
            <Section title={t('supporterrand:hand_over.copied_title')}>
              <HandOverCopied preview={preview.value} />
            </Section>
            <FormControl id="hand-over-message" className="w-full">
              <FormLabel>{t('supporterrand:hand_over.message')}</FormLabel>
              <Textarea
                className="w-full"
                rows={4}
                value={handover.message}
                onChange={(event) => {
                  handover.setMessage(event.target.value);
                }}
              />
              <FormHelperText>{t('supporterrand:hand_over.message_hint')}</FormHelperText>
            </FormControl>
          </>
        : null}

        {handover.failed ?
          <Notice type="error">{t('supporterrand:hand_over.failed')}</Notice>
        : null}
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={handover.sending}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onHandOver()}
          disabled={!ready || saving}
          loading={handover.sending}
          loadingText={t('supporterrand:hand_over.sending')}
        >
          {t('supporterrand:hand_over.submit')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default HandOverModal;
