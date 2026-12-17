'use client';

import {
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportHandoverTarget,
} from '@data-contracts/backend/data-contracts';
import { getHandoverTargets } from '@services/supportmanagement/support-handover-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { useCallback, useEffect, useState } from 'react';

import { HANDOVER_RELATION_TYPE, targetDisplayName } from './use-hand-over';

/** An uppdrag: the errand handed over to a verksamhet, as far as NOT can read it. */
export interface Assignment {
  relationId: string;
  /** The verksamhet's name, or its namespace when it is not one handed over to any more. */
  target: string;
  title?: string;
  errandNumber?: string;
  status?: string;
}

const toAssignment = (relation: ErrandRelation, targets: SupportHandoverTarget[]): Assignment => {
  return {
    relationId: relation.id,
    target: targetDisplayName(targets, relation.related.namespace ?? ''),
    ...(relation.relatedTitle && { title: relation.relatedTitle }),
    ...(relation.relatedErrand?.errandNumber && { errandNumber: relation.relatedErrand.errandNumber }),
    ...(relation.relatedErrand?.status && { status: relation.relatedErrand.status }),
  };
};

/**
 * The uppdrag sent from the errand: the errands it was handed over to, read from its relations. One handed over from
 * the Mer menu is among them too. `undefined` while they are read, and when they cannot be.
 */
export const useAssignments = (errandId: string | undefined) => {
  const [assignments, setAssignments] = useState<Assignment[]>();

  const reload = useCallback(() => {
    if (!errandId) return;
    Promise.all([getErrandRelations(errandId), getHandoverTargets().catch(() => [])]).then(
      ([relations, targets]) => {
        setAssignments(
          relations
            .filter(
              (relation) =>
                relation.type === HANDOVER_RELATION_TYPE && relation.direction === ErrandRelationDirectionEnum.OUTGOING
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
