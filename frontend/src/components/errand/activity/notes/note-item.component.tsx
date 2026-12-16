'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Avatar, Button, Label } from '@sk-web-gui/react';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import AttachmentItem from '../../attachments/attachment-item.component';
import ItemMenu from '../../details/shared/item-menu.component';
import { formatDateTime } from '../../shared/format-date-time';
import { initialsOf, notePreview, StoredNote } from './note-helpers';

interface NoteItemProps {
  note: StoredNote;
  /** The writer's name, or their username when it is not known. */
  authorName: string;
  categoryLabel: string;
  onDownload: (attachment: SupportErrandAttachment) => void;
  /** Left out on a closed errand, whose notes cannot be changed. */
  actions?: {
    onEdit: (note: StoredNote) => void;
    onRemove: (note: StoredNote) => void;
  };
}

/** One note: who wrote it and when, its type, participants, subject, text and files. */
const NoteItem = ({ note, authorName, categoryLabel, onDownload, actions }: NoteItemProps) => {
  const { t } = useTranslation();
  const subject = note.subject ?? '';
  const participants = (note.participants ?? []).map(({ name }) => name).join(', ');
  const attachments = note.attachments ?? [];
  const body = note.body ?? '';
  const preview = notePreview(body);
  const [expanded, setExpanded] = useState(false);

  return (
    <li className="flex flex-col gap-12 py-16 border-b-1 border-divider last:border-b-0">
      <div className="flex items-center gap-12">
        <Avatar size="sm" rounded initials={initialsOf(authorName)} />
        <span>{authorName}</span>
        {note.created ?
          <span className="text-small text-dark-secondary">{formatDateTime(note.created)}</span>
        : null}
        {categoryLabel ?
          <Label rounded inverted>
            {categoryLabel}
          </Label>
        : null}
        {actions ?
          <div className="ml-auto">
            <ItemMenu
              label={t('supporterrand:notes.more_choices', { subject })}
              choices={[
                {
                  label: t('supporterrand:notes.edit'),
                  icon: Pencil,
                  onSelect: () => {
                    actions.onEdit(note);
                  },
                },
                {
                  label: t('supporterrand:notes.remove'),
                  icon: Trash2,
                  onSelect: () => {
                    actions.onRemove(note);
                  },
                },
              ]}
            />
          </div>
        : null}
      </div>
      {/* A readable line length on wide screens; the row above keeps the full width. */}
      <div className="flex flex-col gap-8 pl-44 min-w-0 max-w-[80ch] break-words">
        {participants ?
          <p className="m-0 text-small">
            <span className="text-dark-secondary">{t('supporterrand:notes.participants_label')}</span> {participants}
          </p>
        : null}
        <p className="m-0 font-bold">{subject}</p>
        <p id={`note-body-${note.id}`} className="m-0 whitespace-pre-wrap">
          {preview && !expanded ? preview : body}
        </p>
        {preview ?
          <Button
            className="self-start"
            variant="link"
            aria-expanded={expanded}
            aria-controls={`note-body-${note.id}`}
            onClick={() => {
              setExpanded((current) => !current);
            }}
          >
            {expanded ? t('supporterrand:notes.show_less') : t('supporterrand:notes.show_all')}
          </Button>
        : null}
        {attachments.length > 0 ?
          <ul aria-label={t('supporterrand:notes.attachments', { subject })} className="list-none m-0 p-0">
            {attachments.map((attachment) => (
              <AttachmentItem key={attachment.id} attachment={attachment} actions={{ onDownload }} />
            ))}
          </ul>
        : null}
      </div>
    </li>
  );
};

export default NoteItem;
