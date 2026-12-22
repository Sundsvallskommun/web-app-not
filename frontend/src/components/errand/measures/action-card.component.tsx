import { Card } from '@sk-web-gui/react';
import { ReactNode } from 'react';

interface ActionCardProps {
  title: string;
  /** The facts under the title, such as who it went to and when; empty ones are left out. */
  facts: (string | undefined)[];
  /** A status label, at the right. */
  status?: ReactNode;
  /** The "..." menu, at the far right. */
  menu?: ReactNode;
}

/** One item under Åtgärder, an uppdrag or an action for the customer: a card with its facts and status. */
const ActionCard = ({ title, facts, status, menu }: ActionCardProps) => (
  <li>
    <Card>
      {/* The row's own layout and padding: Card.Body's are made for article cards. */}
      <Card.Body className="w-full grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-16 gap-y-10 px-16 py-14">
        <div className="flex flex-col gap-2 break-words">
          <span>{title}</span>
          <span className="flex flex-wrap gap-x-10 gap-y-4 text-small text-dark-secondary">
            {facts.filter(Boolean).map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
          </span>
        </div>
        <span>{status}</span>
        <span>{menu}</span>
      </Card.Body>
    </Card>
  </li>
);

export default ActionCard;
