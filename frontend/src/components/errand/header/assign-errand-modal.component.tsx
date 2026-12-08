'use client';

import { Button, FormControl, FormErrorMessage, FormLabel, Modal, Select } from '@sk-web-gui/react';
import { useUserStore } from '@stores/index';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Admin } from '../../admins/use-admins';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';
import { assigning } from './errand-status-changes';

interface AssignErrandModalProps {
  errand: StoredErrand;
  /** The handlers to choose from; undefined while they are fetched. */
  admins?: readonly Admin[];
  onClose: () => void;
}

/** Lets the handler pick a colleague from the admin group and hands the errand to them. */
const AssignErrandModal = ({ errand, admins, onClose }: AssignErrandModalProps) => {
  const { t } = useTranslation();
  const myUsername = useUserStore((store) => store.user.username);
  const { save, saving } = useSaveErrand();
  const [username, setUsername] = useState('');

  const colleagues = (admins ?? []).filter((admin) => admin.username !== errand.assignedUserId);
  const noAdmins = admins?.length === 0;

  const onAssign = async () => {
    const chosen = colleagues.find((admin) => admin.username === username);
    if (!chosen) return;
    const outcome = await save(errand, assigning(errand, chosen.username), {
      success: t('supporterrand:assign_errand.saved', { name: chosen.displayName }),
      failure: t('supporterrand:assign_errand.failed'),
    });
    if (outcome !== 'failed') onClose();
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:assign_errand.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <FormControl id="errand-assignee" className="w-full" invalid={noAdmins}>
          <FormLabel>{t('supporterrand:assign_errand.label')}</FormLabel>
          <Select
            className="w-full"
            value={username}
            disabled={!admins || noAdmins}
            onChange={(event) => {
              setUsername(event.target.value);
            }}
          >
            <Select.Option value="" disabled>
              {t('supporterrand:assign_errand.choose')}
            </Select.Option>
            {colleagues.map((admin) => (
              <Select.Option key={admin.username} value={admin.username}>
                {admin.username === myUsername ?
                  t('supporterrand:assign_errand.you', { name: admin.displayName })
                : admin.displayName}
              </Select.Option>
            ))}
          </Select>
          {noAdmins ?
            <FormErrorMessage>{t('supporterrand:assign_errand.no_admins')}</FormErrorMessage>
          : null}
        </FormControl>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onAssign()}
          disabled={!username}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('supporterrand:assign_errand.confirm')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default AssignErrandModal;
