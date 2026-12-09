import { Request } from 'express';
import multer, { FileFilterCallback } from 'multer';

import { HttpException } from '@/exceptions/HttpException';

export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

/**
 * File types a handler may upload, and the only types a download keeps (see safeContentType). Nothing here may be
 * rendered as a document by the browser: no text/html, no image/svg+xml.
 */
const ALLOWED_ATTACHMENT_MIME_TYPES: ReadonlySet<string> = new Set([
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
]);

const fileFilter = (_req: Request, file: Express.Multer.File, callback: FileFilterCallback): void => {
  if (ALLOWED_ATTACHMENT_MIME_TYPES.has(file.mimetype)) {
    callback(null, true);
  } else {
    callback(new HttpException(415, `File type ${file.mimetype} is not allowed`));
  }
};

/** Kept in memory: the file is passed straight on to SupportManagement. */
export const attachmentUploadOptions: multer.Options = {
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1, fields: 10, fieldNameSize: 255 },
  // Browsers send file names as UTF-8; busboy would otherwise read them as latin1 and garble å, ä and ö.
  defParamCharset: 'utf8',
  fileFilter,
};

/** Most files one message may carry. */
const MAX_MESSAGE_FILES = 10;

/** As attachmentUploadOptions, for a message: several files, plus the message's text fields. */
export const messageUploadOptions: multer.Options = {
  ...attachmentUploadOptions,
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: MAX_MESSAGE_FILES, fields: 100, fieldNameSize: 255 },
};

/**
 * The Content-Type a download is served with. Anything outside the upload list - which includes files that reached
 * the errand some other way, or were uploaded under a harmless-looking type - becomes a plain byte stream, so neither
 * the browser nor a blob URL in the frontend can run it as HTML or SVG.
 */
export const safeContentType = (upstreamContentType: string | undefined): string => {
  const [mimeType = ''] = (upstreamContentType ?? '').split(';');
  const normalized = mimeType.trim().toLowerCase();
  return ALLOWED_ATTACHMENT_MIME_TYPES.has(normalized) ? normalized : 'application/octet-stream';
};

/**
 * Served on every download, on top of safeContentType and Content-Disposition: should the browser render the file
 * anyway, it runs in an opaque origin with no scripts and nothing loaded.
 */
export const DOWNLOAD_SECURITY_HEADERS = {
  'Content-Security-Policy': "sandbox; default-src 'none'",
  'Cache-Control': 'private, no-store',
};

/** Always a download, never rendered inline; keeps the file name SupportManagement sent, if any. */
export const attachmentContentDisposition = (upstreamContentDisposition: string | undefined): string => {
  const parameters = (upstreamContentDisposition ?? '')
    .split(';')
    .slice(1)
    .map(part => part.trim())
    .filter(Boolean);
  return ['attachment', ...parameters].join('; ');
};
