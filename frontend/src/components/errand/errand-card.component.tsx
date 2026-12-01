import { ReactNode } from 'react';

interface ErrandCardProps {
  title: string;
  children?: ReactNode;
}

const ErrandCard = ({ title, children }: ErrandCardProps) => (
  <section className="bg-background-content border-1 border-divider rounded-groups p-24 md:p-32 flex flex-col gap-24">
    <h2 className="text-h3-sm md:text-h3-md mb-0">{title}</h2>
    {children}
  </section>
);

export default ErrandCard;
