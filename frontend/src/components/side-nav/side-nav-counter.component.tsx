import { Badge, Spinner } from '@sk-web-gui/react';

interface SideNavCounterProps {
  count: number | null | undefined;
  active: boolean;
}

export default function SideNavCounter({ count, active }: Readonly<SideNavCounterProps>) {
  if (count === undefined) return <Spinner color="vattjom" size={2} />;
  if (count === null) return null;

  return <Badge counter={count > 999 ? '999+' : count} color="vattjom" inverted={!active} />;
}
