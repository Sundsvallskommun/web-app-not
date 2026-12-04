'use client';

import { Button } from '@sk-web-gui/react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** "Lägg till" in the heading of a section. It does nothing yet when pressed. */
const AddButton = ({
  label,
}: {
  /** What is added, for screen readers; begins with the visible text. */ label: string;
}) => {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      size="sm"
      variant="tertiary"
      showBackground={false}
      leftIcon={<Plus aria-hidden />}
      aria-label={label}
    >
      {t('supporterrand:details.add')}
    </Button>
  );
};

export default AddButton;
