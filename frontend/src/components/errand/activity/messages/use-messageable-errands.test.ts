import {
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportConversationTypeEnum,
} from '@data-contracts/backend/data-contracts';
import { ErrandConversation } from '@stores/index';
import { describe, expect, it } from 'vitest';

import { toMessageableErrands } from './use-messageable-errands';

const relation = (
  id: string,
  type: string,
  direction: ErrandRelationDirectionEnum,
  resourceId = 'other-errand',
  /** null for an errand NOT could not resolve. */
  errandNumber: string | null = 'KC-2020-000001'
): ErrandRelation => ({
  id,
  type,
  direction,
  removable: false,
  related: { resourceId, type: 'case', service: 'supportmanagement', namespace: 'AOT' },
  ...(errandNumber !== null && { relatedErrand: { errandNumber } }),
  relatedTitle: 'Nytt ärende',
});

const conversationFor = (relationId: string): ErrandConversation => ({
  id: 'conversation',
  type: SupportConversationTypeEnum.INTERNAL,
  relationIds: [relationId],
  messages: [],
  writers: {},
  handlers: {},
});

const { OUTGOING, INCOMING } = ErrandRelationDirectionEnum;

describe('toMessageableErrands', () => {
  it('offers a related errand of any kind, named and with its verksamhet', () => {
    expect(
      toMessageableErrands(
        [relation('link', 'LINK', OUTGOING)],
        [],
        [{ namespace: 'AOT', displayName: 'Arbetsmarknad' }]
      )
    ).toEqual([
      { relationId: 'link', errandNumber: 'KC-2020-000001', title: 'Nytt ärende', department: 'Arbetsmarknad' },
    ]);
  });

  it('does not offer a Casedata errand (MEX), resolved though it is, as messages to Casedata are not built yet', () => {
    const toMex: ErrandRelation = {
      ...relation('uppdrag', 'SUPPORT_REQUEST', OUTGOING, '4012', 'MEX-2026-000001'),
      related: { resourceId: '4012', type: 'case', service: 'case-data', namespace: 'SBK_MEX' },
    };

    expect(toMessageableErrands([toMex, relation('link', 'LINK', OUTGOING)], [], [])).toEqual([
      expect.objectContaining({ relationId: 'link' }),
    ]);
  });

  it('offers an errand once for a pair of relations, through the outgoing one', () => {
    const errands = toMessageableErrands(
      [relation('from', 'SUPPORT_REQUEST_FROM', INCOMING), relation('to', 'SUPPORT_REQUEST', OUTGOING)],
      [],
      []
    );

    expect(errands.map(({ relationId }) => relationId)).toEqual(['to']);
  });

  it('writes through the relation a conversation is held for already, so the message joins that thread', () => {
    const errands = toMessageableErrands(
      [relation('to', 'HANDOVER', OUTGOING), relation('from', 'HANDOVER_FROM', INCOMING)],
      [conversationFor('from')],
      []
    );

    expect(errands.map(({ relationId }) => relationId)).toEqual(['from']);
  });

  it('offers an errand related only from the other end', () => {
    expect(toMessageableErrands([relation('from', 'HANDOVER', INCOMING)], [], [])).toHaveLength(1);
  });

  it('leaves out an errand NOT could not resolve, whose handlers it cannot reach', () => {
    expect(toMessageableErrands([relation('case-data', 'LINK', OUTGOING, 'case-data-errand', null)], [], [])).toEqual(
      []
    );
  });

  it('offers each related errand of its own', () => {
    const errands = toMessageableErrands(
      [relation('first', 'LINK', OUTGOING, 'first-errand'), relation('second', 'HANDOVER', OUTGOING, 'second-errand')],
      [],
      []
    );

    expect(errands.map(({ relationId }) => relationId)).toEqual(['first', 'second']);
  });
});
