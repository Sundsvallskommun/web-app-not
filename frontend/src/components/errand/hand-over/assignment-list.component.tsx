'use client';

import { Label } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { Assignment } from './use-assignments';

/** "Uppdrag till verksamheter": what the verksamheter were asked to do, with their errands' status there. */
const AssignmentList = ({ assignments }: { assignments?: Assignment[] }) => {
  const { t } = useTranslation();

  return (
    <section className="flex flex-col gap-8">
      <h3 className="text-label-medium mb-0">{t('supporterrand:assignment.list_title')}</h3>
      {assignments?.length ?
        <ul aria-label={t('supporterrand:assignment.list_title')} className="list-none m-0 p-0">
          {assignments.map((assignment) => (
            <li
              key={assignment.relationId}
              className="flex items-start gap-8 py-12 border-b-1 border-divider last:border-b-0"
            >
              <div className="grow min-w-0 flex flex-col gap-4 break-words">
                <span>{assignment.title ?? assignment.errandNumber ?? assignment.target}</span>
                <span className="text-small text-dark-secondary">
                  {[assignment.target, assignment.errandNumber].filter(Boolean).join(' · ')}
                </span>
              </div>
              {assignment.status ?
                <Label rounded inverted>
                  {assignment.status}
                </Label>
              : null}
            </li>
          ))}
        </ul>
      : <p className="m-0 italic text-dark-secondary">{t('supporterrand:assignment.list_empty')}</p>}
    </section>
  );
};

export default AssignmentList;
