'use client';

import { Combobox, FormControl, FormErrorMessage, FormLabel } from '@sk-web-gui/react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface LabelLevelSelectProps {
  label: string;
  options: { id: string; name: string }[];
  selectedId?: string;
  disabled?: boolean;
  /** Shown below the select, which is then marked invalid. */
  error?: string;
  onSelect: (id: string) => void;
}

/** A searchable select for one level of the label tree. */
const LabelLevelSelect = ({ label, options, selectedId, disabled, error, onSelect }: LabelLevelSelectProps) => {
  const { t } = useTranslation();
  const id = useId();
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const selectedName = options.find((option) => option.id === selectedId)?.name;

  return (
    <FormControl id={id} className="w-full" disabled={disabled} invalid={!!error}>
      <FormLabel>{label}</FormLabel>
      <Combobox
        className="w-full"
        // The combobox learns the names of its options late, so the placeholder stands in for the selected one.
        placeholder={selectedName ?? t('supporterrand:details.choose', { label: label.toLowerCase() })}
        value={selectedId ?? ''}
        onSelect={(event) => {
          const picked = event.target.value;
          if (typeof picked === 'string' && picked !== selectedId) onSelect(picked);
        }}
        // The built-in filter also matches the options' values, which are UUIDs.
        autofilter={false}
        searchValue={search}
        // Only its own clearing, on close: reporting the text back as well would race with the input below.
        onChangeSearch={(event) => {
          if (event.target.value === '') setSearch('');
        }}
      >
        <Combobox.Input
          className="w-full"
          disabled={disabled}
          onChangeSearch={(event) => {
            setSearch(event.target.value);
          }}
        />
        <Combobox.List className="!max-h-[30rem]">
          {options
            .filter(({ name }) => name.toLowerCase().includes(needle))
            .map((option) => (
              <Combobox.Option key={option.id} value={option.id}>
                {option.name}
              </Combobox.Option>
            ))}
        </Combobox.List>
      </Combobox>
      {error ?
        <FormErrorMessage>{error}</FormErrorMessage>
      : null}
    </FormControl>
  );
};

export default LabelLevelSelect;
