import { SUPPORTMANAGEMENT_SENDER_EMAIL, SUPPORTMANAGEMENT_SENDER_SMS } from '@/config';
import { supportErrandsPath } from '@/config/supportmanagement';
import {
  Communication,
  CommunicationCommunicationTypeEnum,
  EmailAttachment,
  EmailRequest,
  Errand,
  SmsRequest,
  WebMessageRequest,
} from '@/data-contracts/supportmanagement/data-contracts';
import { SupportEmailInput, SupportSmsInput, SupportWebMessageInput } from '@/dtos/supportmanagement/support-message.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

import { assertMessageAllowed, MessageKind } from './support-message-rules';
import { errandSubject } from './support-message-subject';

const toAttachments = (files: Express.Multer.File[] = []): EmailAttachment[] =>
  files.map(file => ({ fileName: file.originalname, base64EncodedString: file.buffer.toString('base64') }));

type MessageRequest = EmailRequest | SmsRequest | WebMessageRequest;

/**
 * Sends the message once the errand allows it; `data` is built only then, from the errand. SupportManagement saves it on the errand as a
 * communication.
 */
const send = async (
  apiService: ApiService,
  errandId: string,
  kind: MessageKind,
  data: (errand: Errand) => Promise<MessageRequest> | MessageRequest,
  user: User,
) => {
  const errand = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  assertMessageAllowed({ kind, errand: errand.data });
  await apiService.post<unknown>({ url: supportErrandsPath(errandId, 'communication', kind), data: await data(errand.data), sentBy: user });
};

/** The errand's emails, SMS and web messages, sent and received. */
export const listSupportMessages = async (apiService: ApiService, errandId: string, user: User): Promise<Communication[]> => {
  const res = await apiService.get<Communication[]>({ url: supportErrandsPath(errandId, 'communication'), sentBy: user });
  return res.data;
};

/**
 * The headers that put a reply in the same thread as the email it answers. SupportManagement gives every email a
 * MESSAGE_ID, and threads are followed through IN_REPLY_TO and REFERENCES.
 */
const replyHeaders = async (apiService: ApiService, errandId: string, replyTo: string, user: User): Promise<Record<string, string[]>> => {
  const answered = (await listSupportMessages(apiService, errandId, user)).find(
    message => message.communicationID === replyTo && message.communicationType === CommunicationCommunicationTypeEnum.EMAIL,
  );
  const messageId = answered?.emailHeaders?.MESSAGE_ID?.[0];
  if (!messageId) {
    throw new HttpException(400, 'replyTo is not an email on this errand');
  }
  return { IN_REPLY_TO: [messageId], REFERENCES: [...(answered.emailHeaders?.REFERENCES ?? []), messageId] };
};

export const sendSupportEmail = async (
  apiService: ApiService,
  errandId: string,
  input: SupportEmailInput,
  files: Express.Multer.File[] | undefined,
  user: User,
) => {
  const data = async (errand: Errand): Promise<EmailRequest> => {
    const emailHeaders = input.replyTo ? await replyHeaders(apiService, errandId, input.replyTo, user) : undefined;
    return {
      sender: SUPPORTMANAGEMENT_SENDER_EMAIL,
      // The name the recipient sees the email as from, as Draken sets it; the address stays the configured one.
      ...(user.name.trim() && { senderName: user.name }),
      recipients: input.recipients,
      ...(input.cc?.length && { cc: input.cc }),
      subject: errandSubject(input.subject, errand.errandNumber),
      htmlMessage: input.htmlMessage,
      message: input.message,
      attachments: toAttachments(files),
      attachmentIds: input.attachmentIds ?? [],
      ...(emailHeaders && { emailHeaders }),
    };
  };
  return send(apiService, errandId, 'email', data, user);
};

export const sendSupportSms = (apiService: ApiService, errandId: string, input: SupportSmsInput, user: User) => {
  const data: SmsRequest = { sender: SUPPORTMANAGEMENT_SENDER_SMS, recipient: input.recipient, message: input.message };
  return send(apiService, errandId, 'sms', () => data, user);
};

export const sendSupportWebMessage = (
  apiService: ApiService,
  errandId: string,
  input: SupportWebMessageInput,
  files: Express.Multer.File[] | undefined,
  user: User,
) => {
  const data: WebMessageRequest = { message: input.message, attachments: toAttachments(files), attachmentIds: input.attachmentIds ?? [] };
  return send(apiService, errandId, 'webmessage', () => data, user);
};
