'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { ReactNode, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { ErrandFormValues, toErrandFormValues } from './errand-form-values';

interface ErrandFormProps {
  errand?: EnrichedSupportErrand;
  children: ReactNode;
}

/**
 * Makes the errand available as a form to everything inside (`useFormContext<ErrandFormValues>()`). Renders no
 * `<form>` element, since the errand page will hold other forms, and forms cannot be nested.
 *
 * When the errand changes, as when its status is saved, fields the handler has edited keep their edits and the rest
 * follow the errand. Remount to drop the edits.
 */
const ErrandForm = ({ errand, children }: ErrandFormProps) => {
  const values = useMemo(() => toErrandFormValues(errand), [errand]);
  const form = useForm<ErrandFormValues>({ values, resetOptions: { keepDirtyValues: true } });
  return <FormProvider {...form}>{children}</FormProvider>;
};

export default ErrandForm;
