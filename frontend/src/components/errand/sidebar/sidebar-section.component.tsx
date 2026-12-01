import { ReactNode } from 'react';

interface SidebarSectionProps {
  title: string;
  children?: ReactNode;
}

/** One section of the errand sidebar, such as "Om ärendet", separated from the next by a divider. */
const SidebarSection = ({ title, children }: SidebarSectionProps) => (
  <section className="px-24 py-32 border-b-1 border-divider last:border-b-0 flex flex-col gap-16">
    <h2 className="text-label-medium mb-0">{title}</h2>
    {children}
  </section>
);

export default SidebarSection;
