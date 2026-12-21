'use client';

import { Label } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { NEW_STATUS, ONGOING_STATUS } from '../../../config/supportmanagement';
import ActionCard from '../measures/action-card.component';
import ActionGroup from '../measures/action-group.component';
import { formatMeasureDate } from '../measures/measure-helpers';
import { Assignment } from './use-assignments';

/** The target errand's status code picks the colour: new is blue, ongoing green and any other grey. */
const statusColor = (statusCode?: string) => {
  if (statusCode === NEW_STATUS) return { color: 'vattjom', inverted: false } as const;
  if (statusCode === ONGOING_STATUS) return { color: 'gronsta', inverted: false } as const;
  return { color: 'tertiary', inverted: true } as const;
};

/** "Uppdrag till verksamheter": what the verksamheter were asked to do, with their errands' status there. */
const AssignmentList = ({ assignments }: { assignments?: Assignment[] }) => {
  const { t } = useTranslation();

  return (
    <ActionGroup
      title={t('supporterrand:assignment.list_title')}
      count={assignments?.length}
      empty={t('supporterrand:assignment.list_empty')}
    >
      {assignments?.map((assignment) => (
        <ActionCard
          key={assignment.relationId}
          title={assignment.title ?? assignment.errandNumber ?? assignment.target}
          facts={[
            [assignment.target, assignment.errandNumber, assignment.caseType].filter(Boolean).join(' '),
            assignment.sent && t('supporterrand:assignment.sent_on', { date: formatMeasureDate(assignment.sent) }),
          ]}
          status={
            assignment.status ?
              <Label rounded {...statusColor(assignment.statusCode)} className="whitespace-nowrap">
                {assignment.status}
              </Label>
            : null
          }
        />
      ))}
    </ActionGroup>
  );
};

export default AssignmentList;
