import { describe, expect, it } from 'vitest';

import { Label, LabelMapping, MatchReason } from '@/data-contracts/supportmanagement/data-contracts';
import {
  mockDeprecatedTargetCategoryLabelId,
  mockSecondaryTargetCategoryLabelId,
  mockSupportLabelId,
  mockTargetCategoryLabelId,
  mockTargetDepartmentLabelId,
  mockTargetRootLabelId,
  mockTargetTagRootLabelId,
  mockTargetTypeLabelId,
} from '@/tests/helpers/mock-data';

import { categorizationTree, findCategorizationRoot, nearestLabels, suggestLabel } from './handover-labels';

const type: Label = { id: mockTargetTypeLabelId, classification: 'TYPE', resourceName: 'PERMIT', displayName: 'Tillstånd' };
const category: Label = {
  id: mockTargetCategoryLabelId,
  classification: 'CATEGORY',
  resourceName: 'PARKING',
  displayName: 'Parkering',
  labels: [type],
};
const secondCategory: Label = { id: mockSecondaryTargetCategoryLabelId, classification: 'CATEGORY', resourceName: 'FEES' };
const deprecatedCategory: Label = { id: mockDeprecatedTargetCategoryLabelId, classification: 'CATEGORY', resourceName: 'OLD', deprecated: true };
const department: Label = {
  id: mockTargetDepartmentLabelId,
  classification: 'DEPARTMENT',
  resourceName: 'SBK',
  displayName: 'Stadsbyggnad',
  labels: [category, secondCategory, deprecatedCategory],
};
const root: Label = { id: mockTargetRootLabelId, classification: 'ROOT', resourceName: 'CATEGORIZATION_ROOT', labels: [department] };
const tagRoot: Label = {
  id: mockTargetTagRootLabelId,
  classification: 'ROOT',
  resourceName: 'TAGROOT',
  labels: [{ classification: 'TAG', resourceName: 'TAG' }],
};
const tree = [department];

const exact = (id: string, matchReason = MatchReason.RESOURCE_PATH_MATCH): LabelMapping => ({
  sourceId: mockSupportLabelId,
  suggestedTargetId: id,
  matchReason,
});
const bestEffort = (...ids: string[]): LabelMapping => ({
  sourceId: mockSupportLabelId,
  matchReason: MatchReason.BEST_EFFORT,
  matchCandidates: ids.map(id => ({ id })),
});

describe('findCategorizationRoot', () => {
  it('is the only ROOT label', () => {
    expect(findCategorizationRoot([root])).toBe(root);
  });

  it('is, of several ROOT labels, the one with categories below it', () => {
    expect(findCategorizationRoot([tagRoot, root])).toBe(root);
  });

  it('is undefined when the namespace has no ROOT labels', () => {
    expect(findCategorizationRoot([department])).toBeUndefined();
  });
});

describe('categorizationTree', () => {
  it('is the labels below the root, or the whole structure without one', () => {
    expect(categorizationTree([root], root)).toEqual([department]);
    expect(categorizationTree([department], undefined)).toEqual([department]);
  });
});

describe('suggestLabel', () => {
  it('is the deepest label matched, with the reason it matched', () => {
    expect(suggestLabel(tree, [exact(mockTargetCategoryLabelId), exact(mockTargetTypeLabelId, MatchReason.NAME_EXACT)])).toEqual({
      id: mockTargetTypeLabelId,
      matchReason: MatchReason.NAME_EXACT,
    });
  });

  it('is no label above the category level, deprecated or outside the tree', () => {
    expect(
      suggestLabel(tree, [
        exact(mockTargetDepartmentLabelId),
        exact(mockDeprecatedTargetCategoryLabelId),
        exact(mockTargetRootLabelId),
        bestEffort(mockTargetCategoryLabelId),
      ]),
    ).toBeUndefined();
  });

  it('takes any label in a tree without a category level', () => {
    const flat: Label[] = [{ id: mockTargetCategoryLabelId, classification: 'GROUP', resourceName: 'GROUP' }];
    expect(suggestLabel(flat, [exact(mockTargetCategoryLabelId)])).toEqual({
      id: mockTargetCategoryLabelId,
      matchReason: MatchReason.RESOURCE_PATH_MATCH,
    });
  });
});

describe('nearestLabels', () => {
  it('lists the best-effort candidates nearest first, once each, with their display names from the top', () => {
    const mappings = [bestEffort(mockTargetTypeLabelId, mockSecondaryTargetCategoryLabelId), bestEffort(mockTargetTypeLabelId)];

    expect(nearestLabels(tree, mappings)).toEqual([
      { id: mockTargetTypeLabelId, displayNames: ['Stadsbyggnad', 'Parkering', 'Tillstånd'] },
      { id: mockSecondaryTargetCategoryLabelId, displayNames: ['Stadsbyggnad', 'FEES'] },
    ]);
  });

  it('leaves out candidates that cannot be picked, and exact matches', () => {
    const mappings = [
      bestEffort(mockTargetRootLabelId, mockTargetDepartmentLabelId, mockDeprecatedTargetCategoryLabelId),
      exact(mockTargetCategoryLabelId),
    ];

    expect(nearestLabels(tree, mappings)).toEqual([]);
  });
});
