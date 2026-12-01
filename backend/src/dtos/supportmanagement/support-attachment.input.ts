import { IsOptional, IsUUID } from 'class-validator';

/** The text fields sent with an uploaded file; the file itself is the multipart part `file`. */
export class NewSupportAttachmentInput {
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
