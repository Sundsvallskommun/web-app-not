import { ReactNode } from 'react';

interface ActionGroupProps {
  title: string;
  /** How many items the group holds, shown beside the title; left out while they are read. */
  count?: number;
  /** A note beside the title, such as who can see the group. */
  note?: string;
  empty: string;
  children?: ReactNode;
}

/** A group under Åtgärder, with its count and its items as cards, or a line saying there are none. */
const ActionGroup = ({ title, count, note, empty, children }: ActionGroupProps) => (
  <section className="flex flex-col gap-14">
    <div className="flex flex-wrap items-baseline gap-x-14">
      <h3 className="text-label-medium mb-0">{title}</h3>
      {count !== undefined ?
        <span className="inline-grid place-items-center min-w-22 h-22 px-6 rounded-utility-sm bg-tertiary-surface text-label-small">
          {count}
        </span>
      : null}
      {note ?
        <span className="text-small text-dark-secondary">{note}</span>
      : null}
    </div>
    {count ?
      <ul aria-label={title} className="list-none m-0 p-0 flex flex-col gap-14">
        {children}
      </ul>
    : <p className="m-0 italic text-dark-secondary">{empty}</p>}
  </section>
);

export default ActionGroup;
