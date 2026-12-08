'use client';

import { Button } from '@sk-web-gui/react';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** "Lägg till" in the heading of a section. */
const AddButton = ({
  label,
  onClick,
}: {
  /** What is added, for screen readers; begins with the visible text. */ label: string;
  /** Left out where adding is not built yet: the button then does nothing. */
  onClick?: () => void;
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
      onClick={onClick}
    >
      {t('supporterrand:details.add')}
    </Button>
  );
};

export default AddButton;
