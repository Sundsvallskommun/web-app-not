import { Label, MetadataResponse } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';

const ROOT_CLASSIFICATION = 'ROOT';

/** The labels below the given root, or the whole structure when it has no ROOT labels. */
const selectCategorizationLabels = (labelStructure: Label[], rootResourceName: string): Label[] => {
  const roots = labelStructure.filter(label => label.classification === ROOT_CLASSIFICATION);
  if (roots.length === 0) {
    return labelStructure;
  }
  const [root, ...duplicates] = roots.filter(label => label.resourceName === rootResourceName);
  if (!root || duplicates.length > 0) {
    throw new HttpException(502, `Expected exactly one ROOT label named ${rootResourceName} in the SupportManagement metadata`);
  }
  return root.labels ?? [];
};

/** The metadata with its label structure reduced to the categorization; other label sets have other roots. */
export const withCategorizationLabels = (metadata: MetadataResponse, rootResourceName: string): MetadataResponse => {
  const labelStructure = metadata.labels?.labelStructure;
  if (!labelStructure) {
    return metadata;
  }
  return { ...metadata, labels: { ...metadata.labels, labelStructure: selectCategorizationLabels(labelStructure, rootResourceName) } };
};
