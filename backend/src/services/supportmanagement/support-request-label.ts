import { Label } from '@/data-contracts/supportmanagement/data-contracts';

/** Every path from the top of the label structure down to a label with the resource name, each label above it included. */
const pathsTo = (labels: Label[], resourceName: string): Label[][] =>
  labels.flatMap(label => {
    const below = pathsTo(label.labels ?? [], resourceName).map(path => [label, ...path]);
    return label.resourceName === resourceName ? [[label], ...below] : below;
  });

/**
 * The ids of the label an uppdrag is categorized with in the namespace and of every label above it, root included, as
 * SupportManagement stores an errand's categorization. Matched on resource name, as display names repeat and are edited,
 * and full paths differ between namespaces. Undefined unless the namespace has exactly one such label.
 */
export const supportRequestLabelIds = (labelStructure: Label[], resourceName: string): string[] | undefined => {
  const [path, ...others] = pathsTo(labelStructure, resourceName);
  if (!path || others.length > 0) return undefined;
  const ids = path.flatMap(label => (label.id ? [label.id] : []));
  return ids.length === path.length ? ids : undefined;
};
