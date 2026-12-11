import { ReactNode } from 'react';

interface SidebarSectionProps {
  title: string;
  /** How many items the section holds, shown next to the title when there are any. */
  count?: number;
  /** A button in the heading, such as "Ladda upp". */
  action?: ReactNode;
  children?: ReactNode;
  /** The section's modals. Kept out of the layout, as sk-web-gui's Modal leaves an element where it is rendered. */
  dialogs?: ReactNode;
}

/** One section of the errand sidebar, such as "Om ärendet", separated from the next by a divider. */
const SidebarSection = ({ title, count, action, children, dialogs }: SidebarSectionProps) => (
  <section className="px-24 py-32 border-b-1 border-divider last:border-b-0">
    <div className="flex flex-col gap-16">
      <div className="flex items-center justify-between gap-12 min-h-32">
        <h2 className="text-label-medium mb-0 flex items-center gap-8">
          {title}
          {count ?
            <span className="inline-grid place-items-center min-w-24 h-24 px-6 rounded-utility bg-background-200 text-small font-bold">
              {count}
            </span>
          : null}
        </h2>
        {action}
      </div>
      {children}
    </div>
    {dialogs}
  </section>
);

export default SidebarSection;
