'use client';

import {
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportHandoverTarget,
} from '@data-contracts/backend/data-contracts';
import { getHandoverTargets } from '@services/supportmanagement/support-handover-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { getSupportRequestTargets } from '@services/supportmanagement/support-request-service';
import { useCallback, useEffect, useState } from 'react';

import { HANDOVER_RELATION_TYPE, SUPPORT_REQUEST_RELATION_TYPE, targetDisplayName } from './use-hand-over';

/** An uppdrag is a support request; one sent before those, and a handover from the Mer menu, show as handovers. */
const ASSIGNMENT_RELATION_TYPES = new Set([SUPPORT_REQUEST_RELATION_TYPE, HANDOVER_RELATION_TYPE]);

/** An uppdrag: the errand handed over to a verksamhet, as far as NOT can read it. */
export interface Assignment {
  relationId: string;
  /** The verksamhet's name, or its namespace when it is not one handed over to any more. */
  target: string;
  title?: string;
  errandNumber?: string;
  /** When it was sent: when the relation was made. */
  sent?: string;
  /** The status as CaseStatus words it, e.g. "Inskickat". */
  status?: string;
  /** The status code in the target namespace, e.g. NEW, which picks the label's colour. */
  statusCode?: string;
  caseType?: string;
}

const toAssignment = (relation: ErrandRelation, targets: SupportHandoverTarget[]): Assignment => {
  // A Casedata errand's case type by its display name (e.g. Övrigt), which CaseStatus gives only as a code.
  const caseType = relation.relatedCaseType ?? relation.relatedErrand?.caseType;
  return {
    relationId: relation.id,
    target: targetDisplayName(targets, relation.related.namespace ?? ''),
    ...(relation.relatedTitle && { title: relation.relatedTitle }),
    ...(relation.relatedErrand?.errandNumber && { errandNumber: relation.relatedErrand.errandNumber }),
    ...(relation.created && { sent: relation.created }),
    ...(relation.relatedErrand?.status && { status: relation.relatedErrand.status }),
    ...(relation.relatedStatus && { statusCode: relation.relatedStatus }),
    ...(caseType && { caseType }),
  };
};

/**
 * The uppdrag sent from the errand: the errands it sent support requests to or was handed over to, read from its relations. One handed over from
 * the Mer menu is among them too. `undefined` while they are read, and when they cannot be.
 */
export const useAssignments = (errandId: string | undefined) => {
  const [assignments, setAssignments] = useState<Assignment[]>();

  const reload = useCallback(() => {
    if (!errandId) return;
    // Uppdrag targets name the Casedata verksamheter (MEX) too, which are no handover targets.
    Promise.all([
      getErrandRelations(errandId),
      getHandoverTargets().catch(() => []),
      getSupportRequestTargets().catch(() => []),
    ]).then(
      ([relations, handoverTargets, requestTargets]) => {
        const targets = [...handoverTargets, ...requestTargets];
        setAssignments(
          relations
            .filter(
              (relation) =>
                ASSIGNMENT_RELATION_TYPES.has(relation.type) &&
                relation.direction === ErrandRelationDirectionEnum.OUTGOING
            )
            .map((relation) => toAssignment(relation, targets))
        );
      },
      () => {
        setAssignments(undefined);
      }
    );
  }, [errandId]);

  useEffect(reload, [reload]);

  return { assignments, reload };
};
