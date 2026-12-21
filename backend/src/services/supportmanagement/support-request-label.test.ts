import { describe, expect, it } from 'vitest';

import { Label } from '@/data-contracts/supportmanagement/data-contracts';

import { supportRequestLabelIds } from './support-request-label';

const LABEL = 'REQUEST_FROM_NOT';

const label = (id: string, resourceName: string, labels?: Label[]): Label => ({
  id,
  classification: 'CATEGORY',
  resourceName,
  ...(labels && { labels }),
});

describe('supportRequestLabelIds', () => {
  it('gives the label and every label above it, root first, wherever it sits', () => {
    const structure = [label('root', 'CATEGORYROOT', [label('other', 'OTHER'), label('category', 'NOT', [label('type', LABEL)])])];

    expect(supportRequestLabelIds(structure, LABEL)).toEqual(['root', 'category', 'type']);
  });

  it('finds the label at the top of a structure without root', () => {
    expect(supportRequestLabelIds([label('person', 'PERSON'), label('category', LABEL)], LABEL)).toEqual(['category']);
  });

  it.each([
    ['the namespace has no such label', [label('category', 'NOT_IT')]],
    ['the namespace has it twice', [label('first', 'A', [label('one', LABEL)]), label('second', 'B', [label('two', LABEL)])]],
    ['a label on its path has no id', [{ classification: 'ROOT', resourceName: 'ROOT', labels: [label('type', LABEL)] }]],
  ])('gives nothing when %s', (_case, structure) => {
    expect(supportRequestLabelIds(structure, LABEL)).toBeUndefined();
  });
});
