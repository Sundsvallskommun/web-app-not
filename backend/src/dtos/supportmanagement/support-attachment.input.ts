import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { ErrandAttachmentChannelEnum } from '@/data-contracts/supportmanagement/data-contracts';

/** The text fields sent with an uploaded file; the file itself is the multipart part `file`. */
export class NewSupportAttachmentInput {
  /**
   * How the file reached the municipality, chosen by the handler: WEB_UI for a file of their own, otherwise the channel
   * the customer sent it through. Not inferred, as a handler also uploads files a customer sent, for example by e-mail.
   */
  @IsEnum(ErrandAttachmentChannelEnum)
  channel!: ErrandAttachmentChannelEnum;
  /** Id of an attachment purpose in the namespace's metadata. */
  @IsUUID()
  @IsOptional()
  purposeId?: string;
}

export class SupportAttachmentPurposeInput {
  /** Id of an attachment purpose in the namespace's metadata. */
  @IsUUID()
  purposeId!: string;
}
