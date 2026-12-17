'use client';

import {
  Alert,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Modal,
  Select,
  Spinner,
  Textarea,
  useSnackbar,
} from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { ReactNode } from 'react';
import { useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../../form/errand-form-values';
import { StoredErrand } from '../../save/stored-errand';
import HandOverCategorization from './hand-over-categorization.component';
import HandOverCopied from './hand-over-copied.component';
import { useHandOver } from './use-hand-over';

interface HandOverModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

const Notice = ({ type, children }: { type: 'info' | 'warning' | 'error'; children: ReactNode }) => (
  <Alert type={type}>
    <Alert.Icon />
    <Alert.Content>
      <Alert.Content.Description>{children}</Alert.Content.Description>
    </Alert.Content>
  </Alert>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-12">
    <h3 className="text-h4-md m-0">{title}</h3>
    {children}
  </section>
);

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
  const { targets, namespace, preview, earlier } = handover;

  const targetName = (name: string) =>
    (targets.state === 'loaded' ? targets.value.find((target) => target.namespace === name)?.displayName : undefined) ??
    name;
  const ready = !isDirty && (!!earlier || preview?.state === 'loaded');

  const onHandOver = async () => {
    const handed = await handover.handOver();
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

        <FormControl id="hand-over-target" className="w-full" required>
          <FormLabel>{t('supporterrand:hand_over.target')}</FormLabel>
          <Select
            className="w-full"
            value={namespace}
            disabled={targets.state !== 'loaded' || targets.value.length === 0}
            onChange={(event) => {
              handover.chooseNamespace(event.target.value);
            }}
          >
            <Select.Option value="">{t('supporterrand:hand_over.choose_target')}</Select.Option>
            {targets.state === 'loaded' ?
              targets.value.map((target) => (
                <Select.Option key={target.namespace} value={target.namespace}>
                  {target.displayName}
                </Select.Option>
              ))
            : null}
          </Select>
          {targets.state === 'loaded' && targets.value.length === 0 ?
            <FormHelperText>{t('supporterrand:hand_over.no_targets')}</FormHelperText>
          : null}
          {targets.state === 'failed' ?
            <FormHelperText>{t('supporterrand:hand_over.targets_failed')}</FormHelperText>
          : null}
        </FormControl>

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

        {!earlier && preview?.state === 'loading' ?
          <p className="m-0 flex items-center gap-8">
            <Spinner size={2} /> {t('supporterrand:hand_over.loading_preview')}
          </p>
        : null}
        {!earlier && preview?.state === 'failed' ?
          <Notice type="error">{t('supporterrand:hand_over.preview_failed')}</Notice>
        : null}

        {!earlier && preview?.state === 'loaded' ?
          <>
            <Section title={t('supporterrand:hand_over.registration')}>
              <HandOverCategorization
                preview={preview.value}
                path={handover.labelPath}
                onChange={handover.setLabelPath}
              />
              {preview.value.contactReasons.length > 0 ?
                <FormControl id="hand-over-contact-reason" className="w-full md:w-1/2">
                  <FormLabel>{t('supporterrand:hand_over.contact_reason')}</FormLabel>
                  <Select
                    className="w-full"
                    value={handover.contactReason}
                    onChange={(event) => {
                      handover.setContactReason(event.target.value);
                    }}
                  >
                    <Select.Option value="">{t('supporterrand:hand_over.choose_contact_reason')}</Select.Option>
                    {preview.value.contactReasons.map((reason) => (
                      <Select.Option key={reason} value={reason}>
                        {reason}
                      </Select.Option>
                    ))}
                  </Select>
                </FormControl>
              : null}
            </Section>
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
