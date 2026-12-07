import { SUPPORTMANAGEMENT_SENDER_EMAIL, SUPPORTMANAGEMENT_SENDER_SMS } from '@/config';
import { supportErrandsPath } from '@/config/supportmanagement';
import { EmailAttachment, EmailRequest, Errand, SmsRequest, WebMessageRequest } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportEmailInput, SupportSmsInput, SupportWebMessageInput } from '@/dtos/supportmanagement/support-message.input';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

import { assertMessageAllowed, MessageKind } from './support-message-rules';

const toAttachments = (files: Express.Multer.File[] = []): EmailAttachment[] =>
  files.map(file => ({ fileName: file.originalname, base64EncodedString: file.buffer.toString('base64') }));

/** Sends the message once the errand allows it. SupportManagement saves it on the errand as a communication. */
const send = async (apiService: ApiService, errandId: string, kind: MessageKind, data: EmailRequest | SmsRequest | WebMessageRequest, user: User) => {
  const errand = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  assertMessageAllowed({ kind, errand: errand.data, user });
  await apiService.post<unknown>({ url: supportErrandsPath(errandId, 'communication', kind), data, sentBy: user });
};

export const sendSupportEmail = (
  apiService: ApiService,
  errandId: string,
  input: SupportEmailInput,
  files: Express.Multer.File[] | undefined,
  user: User,
) => {
  const data: EmailRequest = {
    sender: SUPPORTMANAGEMENT_SENDER_EMAIL,
    recipients: input.recipients,
    ...(input.cc?.length && { cc: input.cc }),
    subject: input.subject,
    htmlMessage: input.htmlMessage,
    message: input.message,
    attachments: toAttachments(files),
    attachmentIds: input.attachmentIds ?? [],
  };
  return send(apiService, errandId, 'email', data, user);
};

export const sendSupportSms = (apiService: ApiService, errandId: string, input: SupportSmsInput, user: User) => {
  const data: SmsRequest = { sender: SUPPORTMANAGEMENT_SENDER_SMS, recipient: input.recipient, message: input.message };
  return send(apiService, errandId, 'sms', data, user);
};

export const sendSupportWebMessage = (
  apiService: ApiService,
  errandId: string,
  input: SupportWebMessageInput,
  files: Express.Multer.File[] | undefined,
  user: User,
) => {
  const data: WebMessageRequest = { message: input.message, attachments: toAttachments(files), attachmentIds: input.attachmentIds ?? [] };
  return send(apiService, errandId, 'webmessage', data, user);
};
