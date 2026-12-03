'use client';

import { Label } from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';

type LabelColor = 'vattjom' | 'gronsta' | 'primary' | 'warning' | 'tertiary';

const STATUS_COLORS: Record<string, { color: LabelColor; inverted: boolean }> = {
  NEW: { color: 'vattjom', inverted: false },
  ONGOING: { color: 'gronsta', inverted: false },
  PENDING: { color: 'gronsta', inverted: true },
  SUSPENDED: { color: 'warning', inverted: true },
  SOLVED: { color: 'primary', inverted: false },
};

const FALLBACK_COLOR = { color: 'tertiary', inverted: false } as const;

/** The errand's status as a coloured label, named as the namespace's metadata names it. */
const ErrandStatusLabel = ({ status }: { status: string }) => {
  const displayName = useMetadataStore(
    (store) => store.supportMetadata?.statuses?.find((metadataStatus) => metadataStatus.name === status)?.displayName
  );
  const { color, inverted } = STATUS_COLORS[status] ?? FALLBACK_COLOR;
  return (
    <Label rounded color={color} inverted={inverted} className="whitespace-nowrap">
      {displayName ?? status}
    </Label>
  );
};

export default ErrandStatusLabel;
