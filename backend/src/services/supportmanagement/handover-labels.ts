import { Label, LabelMapping, MatchReason } from '@/data-contracts/supportmanagement/data-contracts';

const ROOT_CLASSIFICATION = 'ROOT';
const CATEGORY_CLASSIFICATION = 'CATEGORY';

const hasCategoryBelow = (label: Label): boolean =>
  (label.labels ?? []).some(child => child.classification === CATEGORY_CLASSIFICATION || hasCategoryBelow(child));

/**
 * The ROOT label a namespace's categorization sits below, such as CATEGORIZATION_ROOT; undefined when the namespace has no
 * ROOT labels and its categorization is the whole label structure. Of several roots (categories and tags, say), the one
 * with categories below it.
 */
export const findCategorizationRoot = (labelStructure: Label[]): Label | undefined => {
  const roots = labelStructure.filter(label => label.classification === ROOT_CLASSIFICATION);
  return roots.length > 1 ? roots.find(hasCategoryBelow) : roots[0];
};

/** The labels a target errand can be categorized with: those below the root, or the whole structure without one. */
export const categorizationTree = (labelStructure: Label[], root: Label | undefined): Label[] => (root ? (root.labels ?? []) : labelStructure);

/** The path from the top of the tree down to the label; empty when the tree does not have it. */
const findLabelPath = (tree: Label[], id: string | undefined): Label[] => {
  if (!id) return [];
  for (const label of tree) {
    if (label.id === id) return [label];
    const pathBelow = findLabelPath(label.labels ?? [], id);
    if (pathBelow.length > 0) return [label, ...pathBelow];
  }
  return [];
};

/** How many levels lie above the tree's first CATEGORY level, such as a level of departments; 0 without one. */
const levelsAboveCategories = (tree: Label[]): number => {
  let level = tree;
  for (let depth = 0; level.length > 0; depth++) {
    if (level.some(label => label.classification === CATEGORY_CLASSIFICATION)) return depth;
    level = level.flatMap(label => label.labels ?? []);
  }
  return 0;
};

/** A path a handler can pick: it reaches the category level and runs through no deprecated label. */
const pickablePaths = (tree: Label[]) => {
  const minimumLength = levelsAboveCategories(tree) + 1;
  return (path: Label[]): boolean => path.length >= minimumLength && !path.some(label => label.deprecated === true);
};

const displayNameOf = (label: Label): string => label.displayName ?? label.resourceName;

/** A label the preview suggests, and on what basis. */
export interface HandoverLabelSuggestion {
  id: string;
  matchReason?: MatchReason;
}

/** A label nearest to the errand's own, offered when nothing matched; its display names from the top of the tree down. */
export interface HandoverNearestLabel {
  id: string;
  displayNames: string[];
}

/**
 * The label to preselect: of the labels SupportManagement matched exactly, the deepest one that can be picked. Matched
 * labels outside the tree, above the category level or below a deprecated label are no suggestion.
 */
export const suggestLabel = (tree: Label[], mappings: LabelMapping[]): HandoverLabelSuggestion | undefined => {
  const isPickable = pickablePaths(tree);
  const deepest = mappings
    .map(mapping => ({ path: findLabelPath(tree, mapping.suggestedTargetId), matchReason: mapping.matchReason }))
    .filter(({ path }) => isPickable(path))
    .reduce<{ path: Label[]; matchReason?: MatchReason } | undefined>(
      (found, suggestion) => (!found || suggestion.path.length > found.path.length ? suggestion : found),
      undefined,
    );
  const id = deepest?.path[deepest.path.length - 1]?.id;
  return id ? { id, ...(deepest.matchReason && { matchReason: deepest.matchReason }) } : undefined;
};

/**
 * The labels to choose from when SupportManagement found no exact match (BEST_EFFORT): its nearest candidates, nearest
 * first, each once, leaving out those that cannot be picked.
 */
export const nearestLabels = (tree: Label[], mappings: LabelMapping[]): HandoverNearestLabel[] => {
  const isPickable = pickablePaths(tree);
  const seen = new Set<string>();
  return mappings
    .filter(mapping => mapping.matchReason === MatchReason.BEST_EFFORT)
    .flatMap(mapping => mapping.matchCandidates ?? [])
    .flatMap(candidate => {
      const path = findLabelPath(tree, candidate.id);
      if (!candidate.id || seen.has(candidate.id) || !isPickable(path)) return [];
      seen.add(candidate.id);
      return [{ id: candidate.id, displayNames: path.map(displayNameOf) }];
    });
};
