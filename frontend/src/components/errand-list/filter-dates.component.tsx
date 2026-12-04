'use client';

import { Button, DatePicker, FormControl, FormLabel, PopupMenu } from '@sk-web-gui/react';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface FilterDatesProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

/** The dates are used on the button, since a date being typed passes through other valid dates. */
const FilterDates = ({ from, to, onChange }: FilterDatesProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const reversed = draftFrom !== '' && draftTo !== '' && draftFrom > draftTo;

  return (
    <div className="relative">
      <PopupMenu
        type="dialog"
        position="under"
        align="start"
        open={open}
        onToggleOpen={(nextOpen) => {
          setOpen(nextOpen);
          setDraftFrom(from);
          setDraftTo(to);
        }}
      >
        <PopupMenu.Button variant="tertiary" showBackground={false} size="sm" rightIcon={<ChevronDown />}>
          {t('errands:column.created')}
        </PopupMenu.Button>
        <PopupMenu.Panel>
          <div className="flex flex-col gap-16 p-16">
            <FormControl id="errand-filter-from">
              <FormLabel>{t('errands:filter.from')}</FormLabel>
              <DatePicker
                type="date"
                value={draftFrom}
                max={draftTo || undefined}
                onChange={(event) => {
                  setDraftFrom(event.target.value);
                }}
              />
            </FormControl>
            <FormControl id="errand-filter-to">
              <FormLabel>{t('errands:filter.to')}</FormLabel>
              <DatePicker
                type="date"
                value={draftTo}
                min={draftFrom || undefined}
                onChange={(event) => {
                  setDraftTo(event.target.value);
                }}
              />
            </FormControl>
            <Button
              disabled={reversed}
              onClick={() => {
                onChange(draftFrom, draftTo);
                setOpen(false);
              }}
            >
              {t('errands:filter.apply')}
            </Button>
          </div>
        </PopupMenu.Panel>
      </PopupMenu>
    </div>
  );
};

export default FilterDates;
