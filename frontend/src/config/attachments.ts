/**
 * Largest file a handler may upload, in bytes.
 * Keep in step with `MAX_ATTACHMENT_BYTES` in backend/src/utils/file-upload.ts, which enforces it.
 */
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

/**
 * File types a handler may upload, so a file the backend would refuse is turned away before it is sent.
 * Keep in step with `ALLOWED_ATTACHMENT_MIME_TYPES` in backend/src/utils/file-upload.ts, which enforces them.
 */
export const ALLOWED_ATTACHMENT_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/gif',
  'image/png',
  'image/tiff',
  'image/bmp',
  'video/quicktime',
  'video/mp4',
  'video/mpeg',
  'video/x-ms-wmv',
  'video/x-msvideo',
  'application/pdf',
  'application/rtf',
  'application/msword',
  'text/plain',
  'application/octet-stream',
  'application/vnd.ms-excel',
  'application/vnd.ms-outlook',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];
