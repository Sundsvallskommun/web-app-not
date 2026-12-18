'use client';

import {
  ErrandRelation,
  ErrandRelationDirectionEnum,
  SupportHandoverPreview,
  SupportHandoverResult,
  SupportHandoverTarget,
  SupportMetadataLabel,
} from '@data-contracts/backend/data-contracts';
import { findLabelPath } from '@services/supportmanagement/label-tree';
import {
  getHandoverTargets,
  handOverErrand,
  previewHandover,
} from '@services/supportmanagement/support-handover-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { randomUuid } from '@utils/random-uuid';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';

/** The relation SupportManagement makes from the errand to the one it hands it over to. */
export const HANDOVER_RELATION_TYPE = 'HANDOVER';

type Loading<T> = { state: 'loading' } | { state: 'failed' } | { state: 'loaded'; value: T };

/** The handover from this errand to the namespace, if it has been handed over there before. */
const earlierHandover = (relations: ErrandRelation[], namespace: string): ErrandRelation | undefined =>
  relations.find(
    (relation) =>
      relation.type === HANDOVER_RELATION_TYPE &&
      relation.direction === ErrandRelationDirectionEnum.OUTGOING &&
      relation.related.namespace === namespace
  );

/** The verksamhet's name, or the namespace itself when it is not among the targets. */
export const targetDisplayName = (targets: SupportHandoverTarget[], namespace: string): string =>
  targets.find((target) => target.namespace === namespace)?.displayName ?? namespace;

/**
 * How a handover went:
 * - `done`: the errand was handed over, and `result` tells to whom.
 * - `conflict`: closing was refused, as someone changed the errand; it is marked stale and the view asks to reload it.
 * - `failed`: nothing was handed over; the handler has been told and may try again.
 */
export type HandOverOutcome = { outcome: 'done'; result: SupportHandoverResult } | { outcome: 'conflict' | 'failed' };

/** What the handler decides besides the namespace and the categorization: an uppdrag also names and describes the errand. */
export interface HandOverDetails {
  shareAttachments: boolean;
  title?: string;
  description?: string;
}

/**
 * The state of handing an errand over: the namespaces to choose from, how the errand would be registered in the one
 * chosen, the handler's choices for the new errand and the handover itself. Each namespace keeps its preview while the
 * dialog is open, and its idempotency key, so a retry after a failure never makes a second errand.
 *
 * With `closeErrand` the errand is closed too, as from the Mer menu: that is a write to the errand, so it waits for the
 * errand's other saves, is checked against the version they leave, and the closed errand replaces the one held.
 */
export const useHandOver = (errand: StoredErrand, { closeErrand }: { closeErrand: boolean }) => {
  const { t } = useTranslation();
  const { write } = useSaveErrand();
  const errandId = errand.id;
  const [targets, setTargets] = useState<Loading<SupportHandoverTarget[]>>({ state: 'loading' });
  // Without them an earlier handover is not shown; SupportManagement then answers with the errand it made before.
  const [relations, setRelations] = useState<ErrandRelation[]>([]);
  const [namespace, setNamespace] = useState('');
  const [previews, setPreviews] = useState<Record<string, Loading<SupportHandoverPreview>>>({});
  const [labelPath, setLabelPath] = useState<SupportMetadataLabel[]>([]);
  const [contactReason, setContactReason] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const idempotencyKeys = useRef(new Map<string, string>());
  // The namespace chosen now, for a preview that arrives after the handler has moved on.
  const chosenNamespace = useRef('');

  useEffect(() => {
    getHandoverTargets().then(
      (value) => {
        setTargets({ state: 'loaded', value });
      },
      () => {
        setTargets({ state: 'failed' });
      }
    );
    getErrandRelations(errandId).then(setRelations, () => undefined);
  }, [errandId]);

  const preview = namespace ? previews[namespace] : undefined;

  /** Chooses the namespace, starting over with what its preview suggests. */
  const chooseNamespace = (chosen: string) => {
    setNamespace(chosen);
    chosenNamespace.current = chosen;
    setFailed(false);
    const known = previews[chosen];
    if (known?.state === 'loaded') {
      setLabelPath(findLabelPath(known.value.labelTree, known.value.suggestedLabel?.id));
      setContactReason(known.value.suggestedContactReason ?? '');
      return;
    }
    setLabelPath([]);
    setContactReason('');
    // Handing over there again would only give back the errand made then, so there is nothing to preview.
    if (!chosen || known?.state === 'loading' || earlierHandover(relations, chosen)) return;
    setPreviews((current) => ({ ...current, [chosen]: { state: 'loading' } }));
    previewHandover(errandId, chosen).then(
      (value) => {
        setPreviews((current) => ({ ...current, [chosen]: { state: 'loaded', value } }));
        // Preselected only while the handler is still on this namespace.
        if (chosenNamespace.current === chosen) {
          setLabelPath(findLabelPath(value.labelTree, value.suggestedLabel?.id));
          setContactReason(value.suggestedContactReason ?? '');
        }
      },
      () => {
        setPreviews((current) => ({ ...current, [chosen]: { state: 'failed' } }));
      }
    );
  };

  /** Hands the errand over with the handler's choices, and closes it with `closeErrand`. */
  const handOver = async ({ shareAttachments, title, description }: HandOverDetails): Promise<HandOverOutcome> => {
    if (!namespace) return { outcome: 'failed' };
    const key = idempotencyKeys.current.get(namespace) ?? randomUuid();
    idempotencyKeys.current.set(namespace, key);
    const deepest = labelPath.at(-1)?.id;
    const input = {
      targetNamespace: namespace,
      closeErrand,
      shareAttachments,
      ...(title?.trim() && { title: title.trim() }),
      ...(description?.trim() && { description: description.trim() }),
      labelIds: deepest ? [deepest] : [],
      ...(contactReason && { contactReason }),
      ...(message.trim() && { message: message.trim() }),
    };
    setSending(true);
    setFailed(false);
    try {
      if (!closeErrand) {
        return { outcome: 'done', result: await handOverErrand(errandId, input, key) };
      }
      let result: SupportHandoverResult | undefined;
      const outcome = await write(
        errand,
        async (current) => {
          result = await handOverErrand(current.id, input, key, current.version);
          if (!result.closedErrand) throw new Error('The closed errand is missing from the answer');
          return result.closedErrand;
        },
        { failure: t('supporterrand:hand_over.failed') }
      );
      if (outcome === 'saved' && result) return { outcome: 'done', result };
      // A failure is told by write, as a toast.
      return { outcome: outcome === 'conflict' ? 'conflict' : 'failed' };
    } catch {
      setFailed(true);
      return { outcome: 'failed' };
    } finally {
      setSending(false);
    }
  };

  return {
    targets,
    namespace,
    chooseNamespace,
    preview,
    /** The handover to the namespace made before, if any: a namespace gets one errand per errand. */
    earlierFor: (target: string) => earlierHandover(relations, target),
    targetName: (target: string) => targetDisplayName(targets.state === 'loaded' ? targets.value : [], target),
    labelPath,
    setLabelPath,
    contactReason,
    setContactReason,
    message,
    setMessage,
    handOver,
    sending,
    failed,
  };
};
export type HandOverState = ReturnType<typeof useHandOver>;
