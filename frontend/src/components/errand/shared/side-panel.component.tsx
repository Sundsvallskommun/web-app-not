'use client';

import { Modal } from '@sk-web-gui/react';
import { ReactNode } from 'react';

interface SidePanelProps {
  label: string;
  onClose: () => void;
  /** The buttons at the bottom of the panel. */
  footer: ReactNode;
  children: ReactNode;
}

// Slides in from the right, as the prototype's side panels (sidopaneler) do.
const SLIDE_IN = {
  enter: 'ease-out duration-300',
  enterFrom: 'translate-x-full',
  enterTo: 'translate-x-0',
  leave: 'ease-in duration-200',
  leaveFrom: 'translate-x-0',
  leaveTo: 'translate-x-full',
};

/**
 * A panel at the right edge of the screen, over the errand, for a longer form than a dialog holds. It is the design
 * system's modal placed at the edge, so it keeps the modal's focus handling, Escape and close button.
 */
const SidePanel = ({ label, onClose, footer, children }: SidePanelProps) => (
  <Modal
    show
    onClose={onClose}
    label={label}
    className="fixed inset-y-0 right-0 h-full w-full max-w-full md:w-[80rem] rounded-none overflow-y-auto pb-24"
    contentTransitionProps={SLIDE_IN}
  >
    <Modal.Content className="flex flex-col gap-24">{children}</Modal.Content>
    <Modal.Footer className="mt-auto pt-16">{footer}</Modal.Footer>
  </Modal>
);

export default SidePanel;
