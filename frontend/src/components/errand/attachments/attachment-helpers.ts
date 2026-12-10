import {
  NewSupportAttachmentInputChannelEnum,
  SupportErrandAttachment,
  SupportMetadataOption,
} from '@data-contracts/backend/data-contracts';

import { ALLOWED_ATTACHMENT_MIME_TYPES, MAX_ATTACHMENT_BYTES } from '../../../config/attachments';

/** When the attachment came in; SupportManagement sets received to created unless told otherwise. */
const receivedAt = (attachment: SupportErrandAttachment): string => attachment.received ?? attachment.created ?? '';

/** The errand's attachments, the most recently received first. SupportManagement lists them in no set order. */
export const newestFirst = (attachments: SupportErrandAttachment[]): SupportErrandAttachment[] =>
  [...attachments].sort((first, second) => receivedAt(second).localeCompare(receivedAt(first)));

const megabytes = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;

export const formatFileSize = (bytes: number): string =>
  bytes >= MEGABYTE ?
    `${megabytes.format(bytes / MEGABYTE)} MB`
  : `${String(Math.max(1, Math.round(bytes / KILOBYTE)))} kB`;

/**
 * The channels an attachment can come through, in the order they are offered: when uploading and when filtering. A
 * channel says how the file arrived, not who sent it: an e-mail may be from the customer or from a colleague.
 */
export const ATTACHMENT_CHANNELS: readonly NewSupportAttachmentInputChannelEnum[] = [
  NewSupportAttachmentInputChannelEnum.WEB_UI,
  NewSupportAttachmentInputChannelEnum.EMAIL,
  NewSupportAttachmentInputChannelEnum.ESERVICE,
  NewSupportAttachmentInputChannelEnum.MY_PAGES,
];

export const isUploadChannel = (value: string): value is NewSupportAttachmentInputChannelEnum =>
  (ATTACHMENT_CHANNELS as readonly string[]).includes(value);

export const isImage = (attachment: SupportErrandAttachment): boolean =>
  attachment.mimeType?.startsWith('image/') ?? false;

/** The purpose's name to show: its display name, or its key when it has none. */
export const purposeLabel = (purpose: { name?: string; displayName?: string | null }): string =>
  purpose.displayName ?? purpose.name ?? '';

export interface PurposeOption {
  id: string;
  label: string;
}

/**
 * The namespace's attachment purposes a handler may pick, in their sort order. A deprecated one is left out, except
 * `current`, the purpose an attachment already has, so it is still shown as chosen.
 */
export const purposeOptions = (purposes: SupportMetadataOption[] | undefined, current?: string): PurposeOption[] =>
  (purposes ?? [])
    .filter((purpose): purpose is SupportMetadataOption & { id: string } =>
      Boolean(purpose.id && (!purpose.deprecated || purpose.id === current))
    )
    .sort((first, second) => (first.sortOrder ?? 0) - (second.sortOrder ?? 0))
    .map((purpose) => ({ id: purpose.id, label: purposeLabel(purpose) }));

/**
 * Every attachment purpose of the namespace, deprecated ones too, in their sort order: for filtering, where an older
 * attachment may still have a purpose that can no longer be given.
 */
export const allPurposeOptions = (
  purposes: SupportMetadataOption[] | undefined
): (PurposeOption & { deprecated: boolean })[] =>
  (purposes ?? [])
    .filter((purpose): purpose is SupportMetadataOption & { id: string } => Boolean(purpose.id))
    .sort((first, second) => (first.sortOrder ?? 0) - (second.sortOrder ?? 0))
    .map((purpose) => ({ id: purpose.id, label: purposeLabel(purpose), deprecated: purpose.deprecated ?? false }));

/** Stands for "no purpose" among the purposes filtered on; purpose ids are UUIDs, so it cannot clash. */
export const NO_PURPOSE = 'none';

export interface AttachmentFilter {
  /** Only attachments that came through one of these channels; none chosen means any channel. */
  channels: string[];
  /** Only attachments with one of these purpose ids (or NO_PURPOSE); none chosen means any purpose. */
  purposes: string[];
}

export const NO_FILTER: AttachmentFilter = { channels: [], purposes: [] };

export const matchesFilter = (attachment: SupportErrandAttachment, filter: AttachmentFilter): boolean =>
  (filter.channels.length === 0 ||
    (attachment.channel !== undefined && filter.channels.includes(attachment.channel))) &&
  (filter.purposes.length === 0 || filter.purposes.includes(attachment.purpose?.id ?? NO_PURPOSE));

/** Why a file cannot be uploaded, or undefined when it can. */
export type FileProblem = 'type' | 'size' | 'empty';

/**
 * Checks a file against the rules the backend enforces. A browser that does not know a file's type leaves it empty
 * and sends the file as application/octet-stream, which is allowed.
 */
export const fileProblem = (file: File): FileProblem | undefined => {
  if (file.size === 0) return 'empty';
  if (file.size > MAX_ATTACHMENT_BYTES) return 'size';
  if (file.type && !ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type)) return 'type';
  return undefined;
};

/** The largest file allowed, in whole megabytes, for messages to the handler. */
export const MAX_ATTACHMENT_MEGABYTES = MAX_ATTACHMENT_BYTES / MEGABYTE;
