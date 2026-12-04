import { describe, expect, it } from 'vitest';

import { Label } from '@/data-contracts/supportmanagement/data-contracts';

import { withCategorizationLabels } from './categorization-labels';

const label = (classification: string, resourceName: string, labels: Label[] = []): Label => ({ classification, resourceName, labels });
const category = label('CATEGORY', 'A_CATEGORY', [label('TYPE', 'A_TYPE')]);
const root = label('ROOT', 'THE_ROOT', [category]);
const tagRoot = label('ROOT', 'TAG_ROOT', [label('TAG', 'A_TAG')]);

const select = (labelStructure: Label[]) => withCategorizationLabels({ labels: { labelStructure } }, 'THE_ROOT').labels?.labelStructure;

describe('withCategorizationLabels', () => {
  it('keeps the levels below the root and leaves other roots out', () => {
    expect(select([tagRoot, root])).toEqual([category]);
  });

  it('leaves a structure without roots as it is', () => {
    expect(select([category])).toEqual([category]);
  });

  it('leaves metadata without labels as it is', () => {
    expect(withCategorizationLabels({ categories: [] }, 'THE_ROOT')).toEqual({ categories: [] });
  });

  it.each([[[tagRoot]], [[root, root]]])('fails with 502 when the root is missing or duplicated', labelStructure => {
    expect(() => select(labelStructure)).toThrow(expect.objectContaining({ status: 502 }) as Error);
  });
});
