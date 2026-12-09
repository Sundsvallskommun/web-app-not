'use client';

import { Button, PopupMenu } from '@sk-web-gui/react';
import { Ellipsis, LucideIcon } from 'lucide-react';

/** A choice in the menu. Picking it closes the menu. */
export interface ItemMenuChoice {
  label: string;
  icon: LucideIcon;
  /** Left out where the choice is not built yet: it then only closes the menu. */
  onSelect?: () => void;
}

interface ItemMenuProps {
  /** Names the menu to screen readers, since its button only shows an icon. */
  label: string;
  choices: ItemMenuChoice[];
}

/** The "..." menu of a stakeholder or place. */
const ItemMenu = ({ label, choices }: ItemMenuProps) => (
  <div className="relative shrink-0">
    <PopupMenu align="end" autoPosition>
      <PopupMenu.Button type="button" size="sm" variant="tertiary" showBackground={false} iconButton aria-label={label}>
        <Ellipsis aria-hidden />
      </PopupMenu.Button>
      <PopupMenu.Panel>
        <PopupMenu.Items>
          {choices.map(({ label: choice, icon: ChoiceIcon, onSelect }) => (
            <PopupMenu.Item key={choice}>
              <Button type="button" leftIcon={<ChoiceIcon aria-hidden />} onClick={onSelect}>
                {choice}
              </Button>
            </PopupMenu.Item>
          ))}
        </PopupMenu.Items>
      </PopupMenu.Panel>
    </PopupMenu>
  </div>
);

export default ItemMenu;
