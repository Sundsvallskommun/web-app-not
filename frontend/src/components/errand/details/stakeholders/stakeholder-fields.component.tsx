'use client';

import { FormControl, FormErrorMessage, FormLabel, Input } from '@sk-web-gui/react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import ContactValuesField from './contact-values-field.component';
import { COMPANY, isCompany, PRIVATE, StakeholderDraft } from './stakeholder-draft';

type TextFieldName = 'firstName' | 'lastName' | 'organizationName' | 'careOf' | 'address' | 'zipCode' | 'city';

const LABELS: Record<TextFieldName, string> = {
  firstName: 'first_name',
  lastName: 'last_name',
  organizationName: 'organization_name',
  careOf: 'care_of',
  address: 'address',
  zipCode: 'zip_code',
  city: 'city',
};

/**
 * The stakeholder's details. One found by its number has its name and number from Citizen or LegalEntity, so they
 * cannot be changed; the rest can.
 */
const StakeholderFields = () => {
  const { t } = useTranslation();
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<StakeholderDraft>();
  const [externalIdType, partyId, number] = useWatch({ control, name: ['externalIdType', 'partyId', 'number'] });
  const company = isCompany({ externalIdType });
  const found = !!partyId;

  const textField = (name: TextFieldName, { required = false, readOnly = false } = {}) => {
    const label = t(`supporterrand:stakeholder.${LABELS[name]}`);
    const error = errors[name];
    return (
      <FormControl id={`stakeholder-${name}`} className="w-full" invalid={!!error} required={required}>
        <FormLabel>{label}</FormLabel>
        <Input
          readOnly={readOnly}
          {...register(name, {
            validate: (value) =>
              !required || !!value.trim() || t('supporterrand:stakeholder.required', { field: label }),
          })}
        />
        {error ?
          <FormErrorMessage>{error.message}</FormErrorMessage>
        : null}
      </FormControl>
    );
  };

  return (
    <div className="flex flex-col gap-24">
      {found ?
        <div className="flex flex-col gap-8">
          <FormControl id="stakeholder-number" className="w-full">
            <FormLabel>{t(`supporterrand:stakeholder.number_${company ? COMPANY : PRIVATE}`)}</FormLabel>
            <Input readOnly value={number ?? ''} />
          </FormControl>
          <p className="m-0 text-small text-dark-secondary">{t('supporterrand:stakeholder.found')}</p>
        </div>
      : null}
      {company ?
        textField('organizationName', { required: true, readOnly: found })
      : <div className="grid grid-cols-1 sm:grid-cols-2 gap-16">
          {textField('firstName', { required: true, readOnly: found })}
          {textField('lastName', { required: true, readOnly: found })}
        </div>
      }
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-16">
        {textField('address')}
        {textField('careOf')}
        {textField('zipCode')}
        {textField('city')}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-16">
        <ContactValuesField name="emails" />
        <ContactValuesField name="phoneNumbers" />
      </div>
    </div>
  );
};

export default StakeholderFields;
