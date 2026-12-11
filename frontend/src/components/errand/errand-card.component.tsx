import { ReactNode } from 'react';

interface ErrandCardProps {
  title: string;
  /** A button in the heading, such as "Ny åtgärd". */
  action?: ReactNode;
  children?: ReactNode;
  /** The card's modals. Kept out of the layout, as sk-web-gui's Modal leaves an element where it is rendered. */
  dialogs?: ReactNode;
}

const ErrandCard = ({ title, action, children, dialogs }: ErrandCardProps) => (
  <section className="bg-background-content border-1 border-divider rounded-groups p-24 md:p-32">
    <div className="flex flex-col gap-24">
      <div className="flex items-center justify-between gap-12">
        <h2 className="text-h3-sm md:text-h3-md mb-0">{title}</h2>
        {action}
      </div>
      {children}
    </div>
    {dialogs}
  </section>
);

export default ErrandCard;
