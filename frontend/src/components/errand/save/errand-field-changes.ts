import { UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';

import { ErrandFormValues } from '../form/errand-form-values';
import { relabeling } from './errand-label-changes';

type FieldChanges = {
  [Name in keyof ErrandFormValues]: (value: ErrandFormValues[Name]) => UpdateSupportErrandDto;
};

/**
 * How each field of the errand form is saved on the errand. Typed over the whole form, so a field added to it does not
 * compile until it says how it is saved.
 */
const ERRAND_FIELD_CHANGES: FieldChanges = {
  description: (description) => ({ description }),
  labels: relabeling,
  // Not editable yet, and may hold person numbers that must never be saved: nothing is sent until they are.
  stakeholders: () => ({}),
};

export const ERRAND_FIELDS = Object.keys(ERRAND_FIELD_CHANGES) as (keyof ErrandFormValues)[];

const changesOf = <Name extends keyof ErrandFormValues>(name: Name, value: ErrandFormValues[Name]) =>
  ERRAND_FIELD_CHANGES[name](value);

/** One errand update saving the named fields as they are in `values`. */
export const errandChanges = (
  values: ErrandFormValues,
  names: readonly (keyof ErrandFormValues)[]
): UpdateSupportErrandDto =>
  names.reduce<UpdateSupportErrandDto>((changes, name) => ({ ...changes, ...changesOf(name, values[name]) }), {});
