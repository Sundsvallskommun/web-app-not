'use client';

import { Button } from '@sk-web-gui/react';
import { type ReactNode, useState } from 'react';

interface PendingButtonProps {
  /** Its work; the button shows loading, and takes no more clicks, until it settles. */
  onClick: () => Promise<unknown>;
  children: ReactNode;
}

/** A small tertiary button that shows its own loading while its work runs. */
const PendingButton = ({ onClick, children }: PendingButtonProps) => {
  const [pending, setPending] = useState(false);

  const run = async () => {
    setPending(true);
    try {
      await onClick();
    } finally {
      setPending(false);
    }
  };

  return (
    <Button variant="tertiary" size="sm" loading={pending} disabled={pending} onClick={() => void run()}>
      {children}
    </Button>
  );
};

export default PendingButton;
