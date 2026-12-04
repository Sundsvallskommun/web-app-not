import { SupportMetadataLabel } from '@data-contracts/backend/data-contracts';
import { describe, expect, it } from 'vitest';

import { categorizationError, findLabelPath, labelLevels, replaceCategorization, resolveLabelPath } from './label-tree';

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

  describe('categorizationError', () => {
    const labels = (...ids: string[]) => ids.map((id) => ({ id }));

    it('accepts a path down to a label with nothing below it to pick', () => {
      expect(categorizationError(tree, labels('b', 'b1', 'b1x'), [])).toBeUndefined();
      expect(categorizationError(tree, labels('a'), [])).toBeUndefined();
    });

    it('asks for more when the chosen label has something below it to pick, or nothing is chosen', () => {
      expect(categorizationError(tree, labels('b', 'b1'), [])).toBe('incomplete');
      expect(categorizationError(tree, labels('b'), [])).toBe('incomplete');
      expect(categorizationError(tree, [], [])).toBe('incomplete');
    });

    it('refuses a newly chosen deprecated label, or one below it', () => {
      expect(categorizationError(tree, labels('b', 'b2'), [])).toBe('deprecated');
      expect(categorizationError(tree, labels('old', 'old1'), labels('old'))).toBe('deprecated');
    });

    it('keeps a deprecated label the errand already carries, with nothing more to pick below it', () => {
      expect(categorizationError(tree, labels('old'), labels('old'))).toBeUndefined();
      expect(categorizationError(tree, labels('b', 'b2'), labels('b', 'b2'))).toBeUndefined();
    });
  });
});
