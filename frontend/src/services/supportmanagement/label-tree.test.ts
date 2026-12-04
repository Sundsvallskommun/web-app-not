import { SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { describe, expect, it } from 'vitest';

import { findLabelPath, labelLevels, replaceCategorization, resolveLabelPath } from './label-tree';

const label = (
  id: string,
  classification: string,
  labels: SupportMetadataLabel[] = [],
  deprecated = false
): SupportMetadataLabel => ({ id, classification, resourceName: id, displayName: id, labels, deprecated });

const tree = [
  label('b', 'CATEGORY', [label('b1', 'TYPE', [label('b1x', 'SUBTYPE')]), label('b2', 'TYPE', [], true)]),
  label('a', 'CATEGORY'),
  label('old', 'CATEGORY', [label('old1', 'TYPE'), label('old2', 'TYPE')], true),
];

const levelIds = (id?: string) =>
  labelLevels(tree, findLabelPath(tree, id)).map(({ selected, options }) => [
    selected?.id,
    options.map((option) => option.id),
  ]);

describe('label tree', () => {
  it('finds the path to a label at any depth', () => {
    expect(findLabelPath(tree, 'b1x').map(({ id }) => id)).toEqual(['b', 'b1', 'b1x']);
    expect(findLabelPath(tree, 'missing')).toEqual([]);
    expect(findLabelPath(tree, undefined)).toEqual([]);
  });

  it('resolves the deepest of the errand labels and fills in the labels above it', () => {
    expect(resolveLabelPath(tree, [{ id: 'root' }, { id: 'b1' }]).map(({ id }) => id)).toEqual(['b', 'b1']);
    expect(resolveLabelPath(tree, [{ id: 'root' }])).toEqual([]);
  });

  it('replaces the categorization and keeps ROOT and other label sets', () => {
    const errandLabels = [
      { id: 'a', classification: 'CATEGORY' },
      { id: 'root', classification: 'ROOT' },
      { id: 'gone', classification: 'TYPE' },
      { id: 'tag', classification: 'TAG' },
    ];
    const labels = replaceCategorization(tree, errandLabels, findLabelPath(tree, 'b1'));
    expect(labels.map(({ id }) => id)).toEqual(['root', 'tag', 'b', 'b1']);
    expect(labels[2]).not.toHaveProperty('labels');
  });

  it('has one level when nothing is chosen, or when the chosen label has nothing below it', () => {
    expect(levelIds()).toEqual([[undefined, ['a', 'b']]]);
    expect(levelIds('a')).toEqual([['a', ['a', 'b']]]);
  });

  it('adds a level for each choice that has labels below it, leaving deprecated ones out', () => {
    expect(levelIds('b')).toEqual([
      ['b', ['a', 'b']],
      [undefined, ['b1']],
    ]);
    expect(levelIds('b1x')).toEqual([
      ['b', ['a', 'b']],
      ['b1', ['b1']],
      ['b1x', ['b1x']],
    ]);
  });

  it('keeps a chosen deprecated label, but offers nothing else below it', () => {
    expect(levelIds('old')).toEqual([['old', ['a', 'b', 'old']]]);
    expect(levelIds('old1')).toEqual([
      ['old', ['a', 'b', 'old']],
      ['old1', ['old1']],
    ]);
  });
});
