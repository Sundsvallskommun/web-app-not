import {
  SupportCommunication,
  SupportCommunicationListApiResponse,
  SupportEmailInput,
  SupportMessageViewedInput,
  SupportSmsInput,
  SupportWebMessageInput,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const messagesPath = (errandId: string, ...subPaths: string[]): string =>
  [`supportmanagement/errands/${encodeURIComponent(errandId)}/messages`, ...subPaths.map(encodeURIComponent)].join('/');

/** The errand's emails, SMS and web messages, sent and received. */
export const getSupportMessages = (errandId: string): Promise<SupportCommunication[]> =>
  apiService.get<SupportCommunicationListApiResponse>(messagesPath(errandId)).then((res) => res.data.data);

export const setSupportMessageViewed = (errandId: string, communicationId: string, viewed: boolean): Promise<void> =>
  apiService
    .put(messagesPath(errandId, communicationId, 'viewed'), { viewed } satisfies SupportMessageViewedInput)
    .then(() => undefined);

export const getSupportMessageAttachmentFile = (
  errandId: string,
  communicationId: string,
  attachmentId: string
): Promise<Blob> =>
  apiService
    .get<Blob>(messagesPath(errandId, communicationId, 'attachments', attachmentId), { responseType: 'blob' })
    .then((res) => res.data);

/**
 * Lists are sent as repeated fields, as the backend reads them. New files go to the errand first and along by id, so
 * that an email to several recipients doesn't save them once each.
 */
export const sendSupportEmail = (errandId: string, input: SupportEmailInput): Promise<void> => {
  const form = new FormData();
  input.recipients.forEach((recipient) => {
    form.append('recipients', recipient);
  });
  input.cc?.forEach((recipient) => {
    form.append('cc', recipient);
  });
  form.append('subject', input.subject);
  form.append('htmlMessage', input.htmlMessage);
  form.append('message', input.message);
  input.attachmentIds?.forEach((attachmentId) => {
    form.append('attachmentIds', attachmentId);
  });
  if (input.replyTo) form.append('replyTo', input.replyTo);
  // Not apiService's default application/json, which would make axios send the form as JSON.
  return apiService
    .post(messagesPath(errandId, 'email'), form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then(() => undefined);
};

export const sendSupportSms = (errandId: string, input: SupportSmsInput): Promise<void> =>
  apiService.post(messagesPath(errandId, 'sms'), input).then(() => undefined);

/** To the e-service the errand came from; files go along by id, as with an email. */
export const sendSupportWebMessage = (errandId: string, input: SupportWebMessageInput): Promise<void> => {
  const form = new FormData();
  form.append('message', input.message);
  input.attachmentIds?.forEach((attachmentId) => {
    form.append('attachmentIds', attachmentId);
  });
  return apiService
    .post(messagesPath(errandId, 'webmessage'), form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then(() => undefined);
};
