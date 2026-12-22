'use client';

import {
  EnrichedSupportStakeholder,
  SupportErrandAttachment,
  SupportPlace,
} from '@data-contracts/backend/data-contracts';
import { Checkbox, Spinner } from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { AttachmentsState } from '../attachments/use-attachments';
import { placeName } from '../details/place/place-helpers';
import { stakeholderName } from '../details/stakeholders/stakeholder-helpers';
import { Notice, Section } from './hand-over-layout.component';

interface AssignmentContentsProps {
  stakeholders: EnrichedSupportStakeholder[];
  /** Positions in `stakeholders` of those chosen. */
  stakeholderIndexes: number[];
  onStakeholdersChange: (indexes: number[]) => void;
  places: SupportPlace[];
  includePlaces: boolean;
  onIncludePlacesChange: (include: boolean) => void;
  attachments: AttachmentsState;
  attachmentIds: string[];
  onAttachmentsChange: (ids: string[]) => void;
}

const toggled = <Value,>(values: Value[], value: Value, checked: boolean): Value[] =>
  checked ? [...values, value] : values.filter((existing) => existing !== value);

/**
 * "Det här följer med uppdraget": the errand's stakeholders and attachments, each chosen to go with it or not, and its
 * places, which go all together or not at all.
 */
const AssignmentContents = ({
  stakeholders,
  stakeholderIndexes,
  onStakeholdersChange,
  places,
  includePlaces,
  onIncludePlacesChange,
  attachments,
  attachmentIds,
  onAttachmentsChange,
}: AssignmentContentsProps) => {
  const { t } = useTranslation();
  const roles = useMetadataStore((store) => store.supportMetadata?.roles);
  const roleName = (role: string | undefined) => roles?.find(({ name }) => name === role)?.displayName ?? role;

  return (
    <Section title={t('supporterrand:assignment.contents')}>
      <fieldset className="m-0 flex flex-col gap-8 border-0 p-0">
        <legend className="mb-8 font-bold">{t('supporterrand:assignment.stakeholders')}</legend>
        {stakeholders.length === 0 ?
          <p className="m-0">{t('supporterrand:assignment.no_stakeholders')}</p>
        : stakeholders.map((stakeholder, index) => {
            const role = roleName(stakeholder.role);
            const name = stakeholderName(stakeholder) || t('supporterrand:details.unnamed_stakeholder');
            return (
              <Checkbox
                // The position is what is sent: stakeholders have no id of their own.
                key={index}
                checked={stakeholderIndexes.includes(index)}
                onChange={(event) => {
                  onStakeholdersChange(toggled(stakeholderIndexes, index, event.target.checked));
                }}
              >
                {role ? `${name} (${role})` : name}
              </Checkbox>
            );
          })
        }
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-8 border-0 p-0">
        <legend className="mb-8 font-bold">{t('supporterrand:assignment.places')}</legend>
        {places.length === 0 ?
          <p className="m-0">{t('supporterrand:assignment.no_places')}</p>
        : <Checkbox
            checked={includePlaces}
            onChange={(event) => {
              onIncludePlacesChange(event.target.checked);
            }}
          >
            {places.map(placeName).filter(Boolean).join(', ')}
          </Checkbox>
        }
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-8 border-0 p-0">
        <legend className="mb-8 font-bold">{t('supporterrand:assignment.attachments')}</legend>
        {attachments.status === 'loading' ?
          <Spinner size={2} />
        : null}
        {attachments.status === 'failed' ?
          <Notice type="error">{t('supporterrand:assignment.attachments_failed')}</Notice>
        : null}
        {attachments.status === 'loaded' && attachments.attachments.length === 0 ?
          <p className="m-0">{t('supporterrand:assignment.no_attachments')}</p>
        : null}
        {attachments.status === 'loaded' ?
          attachments.attachments.flatMap((attachment: SupportErrandAttachment) =>
            attachment.id ?
              [
                <Checkbox
                  key={attachment.id}
                  checked={attachmentIds.includes(attachment.id)}
                  onChange={(event) => {
                    onAttachmentsChange(toggled(attachmentIds, attachment.id ?? '', event.target.checked));
                  }}
                >
                  {attachment.fileName ?? attachment.id}
                </Checkbox>,
              ]
            : []
          )
        : null}
      </fieldset>
    </Section>
  );
};

export default AssignmentContents;
