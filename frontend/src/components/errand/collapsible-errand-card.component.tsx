'use client';

import { Disclosure, Icon } from '@sk-web-gui/react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ReactNode, useState } from 'react';

interface CollapsibleErrandCardProps {
  title: string;
  /** Shown instead of the content while the card is collapsed. */
  summary?: ReactNode;
  children: ReactNode;
}

/** An errand card that starts open and can be collapsed. The content stays mounted, so its form fields keep their state. */
const CollapsibleErrandCard = ({ title, summary, children }: CollapsibleErrandCardProps) => {
  const [open, setOpen] = useState(true);
  return (
    <section className="bg-background-content border-1 border-divider rounded-groups p-24 md:p-32">
      <Disclosure.Component className="!m-0" open={open} onToggleOpen={setOpen}>
        <Disclosure.Header className="!p-0 !min-h-0">
          <Disclosure.Title>
            <h2 className="!text-h3-sm md:!text-h3-md">{title}</h2>
          </Disclosure.Title>
          <Disclosure.Button type="button">
            {(isOpen: boolean) => <Icon icon={isOpen ? <ChevronUp /> : <ChevronDown />} />}
          </Disclosure.Button>
        </Disclosure.Header>
        {open ? null : summary}
        <Disclosure.Content className="!mr-0 !mb-0 !p-0 aria-[hidden=false]:!mt-24 text-dark-primary" inert={!open}>
          {children}
        </Disclosure.Content>
      </Disclosure.Component>
    </section>
  );
};

export default CollapsibleErrandCard;
