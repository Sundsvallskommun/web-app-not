'use client';

import {
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportHandoverTarget,
} from '@data-contracts/backend/data-contracts';
import { getHandoverTargets } from '@services/supportmanagement/support-handover-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { ErrandConversation } from '@stores/index';
import { useEffect, useState } from 'react';

import { targetDisplayName } from '../../hand-over/use-hand-over';

/** A related errand whose handlers can be written to, and the relation the conversation with them is held for. */
export interface MessageableErrand {
  relationId: string;
  errandNumber: string;
  title?: string;
  /** The verksamhet's name, or its namespace. */
  department: string;
}

/**
 * Which of the errand's relations to an errand to write through: the one a conversation is held for already, so the
 * message joins that thread; else the errand's own, outgoing; else one from the other errand.
 */
const preferred = (relations: ErrandRelation[], conversations: ErrandConversation[]): ErrandRelation | undefined =>
  relations.find(({ id }) => conversations.some(({ relationIds }) => relationIds.includes(id))) ??
  relations.find(({ direction }) => direction === ErrandRelationDirectionEnum.OUTGOING) ??
  relations[0];

/**
 * Every errand the errand is related to, in either direction and of any kind (a link, a handover, an uppdrag), once
 * each. Only those NOT could resolve: SupportManagement errands it shows, whose handlers a conversation reaches.
 */
export const toMessageableErrands = (
  relations: ErrandRelation[],
  conversations: ErrandConversation[],
  targets: SupportHandoverTarget[]
): MessageableErrand[] => {
  const byErrand = new Map<string, ErrandRelation[]>();
  relations
    .filter(({ relatedErrand }) => !!relatedErrand?.errandNumber)
    .forEach((relation) => {
      byErrand.set(relation.related.resourceId, [...(byErrand.get(relation.related.resourceId) ?? []), relation]);
    });
  return [...byErrand.values()].flatMap((related) => {
    const relation = preferred(related, conversations);
    const errandNumber = relation?.relatedErrand?.errandNumber;
    if (!relation || !errandNumber) return [];
    return [
      {
        relationId: relation.id,
        errandNumber,
        ...(relation.relatedTitle && { title: relation.relatedTitle }),
        department: targetDisplayName(targets, relation.related.namespace ?? ''),
      },
    ];
  });
};

/** The related errands a message can go to; none while they are read, or when they can't be. */
export const useMessageableErrands = (
  errandId: string | undefined,
  conversations: ErrandConversation[]
): MessageableErrand[] => {
  const [read, setRead] = useState<{ relations: ErrandRelation[]; targets: SupportHandoverTarget[] }>();

  useEffect(() => {
    setRead(undefined);
    if (!errandId) return;
    let current = true;
    Promise.all([getErrandRelations(errandId), getHandoverTargets().catch(() => [])]).then(
      ([relations, targets]) => {
        if (current) setRead({ relations, targets });
      },
      (error: unknown) => {
        console.error('Failed to fetch the related errands a message can go to.', error);
      }
    );
    return () => {
      current = false;
    };
  }, [errandId]);

  return read ? toMessageableErrands(read.relations, conversations, read.targets) : [];
};
