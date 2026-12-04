import { SupportErrandLabel, SupportMetadataLabel } from '@data-contracts/backend/data-contracts';

/**
 * The errand categorization: a tree of labels of any depth. Deprecated labels stay in the tree so errands that
 * carry them still resolve, but they, and everything below them, can only be shown, not picked.
 */

/** The path from the top of the tree down to the label; empty when the tree does not have it. */
export const findLabelPath = (tree: SupportMetadataLabel[], id: string | undefined): SupportMetadataLabel[] => {
  if (!id) return [];
  for (const label of tree) {
    if (label.id === id) return [label];
    const pathBelow = findLabelPath(label.labels ?? [], id);
    if (pathBelow.length > 0) return [label, ...pathBelow];
  }
  return [];
};

/** The path down to the errand's deepest label in the tree, also when the errand lacks some label on the way. */
export const resolveLabelPath = (
  tree: SupportMetadataLabel[],
  errandLabels: SupportErrandLabel[]
): SupportMetadataLabel[] =>
  errandLabels
    .map((label) => findLabelPath(tree, label.id))
    .reduce((longest, path) => (path.length > longest.length ? path : longest), []);

const classificationsIn = (tree: SupportMetadataLabel[]): string[] =>
  tree.flatMap((label) => [label.classification, ...classificationsIn(label.labels ?? [])]);

/** The errand's labels with its categorization replaced by the path; ROOT and other label sets are kept. */
export const replaceCategorization = (
  tree: SupportMetadataLabel[],
  errandLabels: SupportErrandLabel[],
  path: SupportMetadataLabel[]
): SupportErrandLabel[] => {
  const categorization = new Set(classificationsIn(tree));
  return [
    ...errandLabels.filter((label) => !label.classification || !categorization.has(label.classification)),
    ...path.map(({ labels: _labels, deprecated: _deprecated, ...label }) => label),
  ];
};

export interface LabelLevel {
  /** The label chosen on this level. */
  selected?: SupportMetadataLabel;
  /** What can be picked, the chosen label included even when deprecated. */
  options: SupportMetadataLabel[];
}

const byDisplayName = (first: SupportMetadataLabel, second: SupportMetadataLabel): number =>
  labelDisplayName(first).localeCompare(labelDisplayName(second), 'sv');

/** One level per label on the path, plus one more when the last label has anything below it to pick. */
export const labelLevels = (tree: SupportMetadataLabel[], path: SupportMetadataLabel[]): LabelLevel[] => {
  const levels: LabelLevel[] = [];
  let labels = tree;
  let parentDeprecated = false;
  for (let depth = 0; depth <= path.length; depth++) {
    const selected = path[depth];
    const options = labels
      .filter((label) => label.id === selected?.id || (!parentDeprecated && !label.deprecated))
      .sort(byDisplayName);
    if (options.length === 0) break;
    levels.push({ selected, options });
    labels = selected?.labels ?? [];
    parentDeprecated = parentDeprecated || selected?.deprecated === true;
  }
  return levels;
};

export const labelDisplayName = (label: SupportMetadataLabel): string => label.displayName ?? label.resourceName;

/**
 * - `incomplete`: there is more to pick below the chosen label, or nothing is chosen.
 * - `deprecated`: a deprecated label, or one below it, is chosen that the saved errand does not carry.
 */
export type CategorizationError = 'incomplete' | 'deprecated';

/** Why the errand's categorization cannot be saved, if it cannot. */
export const categorizationError = (
  tree: SupportMetadataLabel[],
  labels: SupportErrandLabel[],
  savedLabels: SupportErrandLabel[]
): CategorizationError | undefined => {
  const path = resolveLabelPath(tree, labels);
  const saved = new Set(savedLabels.map(({ id }) => id));
  let deprecated = false;
  for (const label of path) {
    deprecated = deprecated || label.deprecated === true;
    if (deprecated && !saved.has(label.id)) return 'deprecated';
  }
  return labelLevels(tree, path).length > path.length ? 'incomplete' : undefined;
};
