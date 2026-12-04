'use client';

import { Button, SearchField } from '@sk-web-gui/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/** The longest search the backend accepts. */
const MAX_LENGTH = 100;

interface ErrandSearchProps {
  /** The search in use; the typed text only becomes it on Enter or the button. */
  search: string;
  onSearch: (search: string) => void;
}

/** A button that opens the search field. The field closes when it's left empty, cleared or on Escape. */
const ErrandSearch = ({ search, onSearch }: ErrandSearchProps) => {
  const { t } = useTranslation();
  const [text, setText] = useState(search);
  const [open, setOpen] = useState(search !== '');
  // Whether what is shown next takes over the focus.
  const [moveFocus, setMoveFocus] = useState(false);

  const show = (nextOpen: boolean, nextMoveFocus: boolean) => {
    setOpen(nextOpen);
    setMoveFocus(nextMoveFocus);
  };

  const clearAndClose = () => {
    setText('');
    onSearch('');
    show(false, true);
  };

  if (!open) {
    return (
      <Button
        variant="tertiary"
        size="sm"
        iconButton
        leftIcon={<Search />}
        aria-label={t('errands:search.label')}
        aria-expanded={false}
        autoFocus={moveFocus}
        onClick={() => {
          show(true, true);
        }}
      />
    );
  }

  return (
    <SearchField
      size="md"
      className="w-full max-w-[40rem]"
      value={text}
      maxLength={MAX_LENGTH}
      aria-label={t('errands:search.label')}
      placeholder={t('errands:search.label')}
      searchLabel={t('errands:search.button')}
      resetAriaLabel={t('errands:search.reset')}
      autoFocus={moveFocus}
      onChange={(event) => {
        setText(event.target.value);
        if (event.target.value === '') onSearch('');
      }}
      onSearch={(value) => {
        onSearch(value.trim());
      }}
      onReset={clearAndClose}
      onKeyDown={(event) => {
        if (event.key === 'Escape') clearAndClose();
      }}
      onBlur={() => {
        if (text === '') show(false, false);
      }}
    />
  );
};

export default ErrandSearch;
