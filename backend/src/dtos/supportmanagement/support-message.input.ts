import { Transform } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

/** A Swedish mobile number in the form SupportManagement requires. */
const SWEDISH_MOBILE_NUMBER = /^\+467[02369]\d{7}$/;

/** SupportManagement keeps subjects and addresses in columns of this size. */
export const SHORT_TEXT_MAX_LENGTH = 255;

/** A multipart field sent once arrives as a string, and as an array only when sent several times. */
export const RepeatedFormField = () => Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? [value] : value));

export const ATTACHMENT_IDS = { description: 'Ids of attachments already on the errand to send along. Repeat the field for each' };

/** The text fields of an email; new files are the multipart parts `files`. */
export class SupportEmailInput {
  @RepeatedFormField()
  @IsArray()
  @ArrayMinSize(1)
  @IsEmail({}, { each: true })
  @MaxLength(SHORT_TEXT_MAX_LENGTH, { each: true })
  @JSONSchema({ description: 'Repeat the field for each recipient' })
  recipients!: string[];

  @RepeatedFormField()
  @IsArray()
  @IsEmail({}, { each: true })
  @MaxLength(SHORT_TEXT_MAX_LENGTH, { each: true })
  @IsOptional()
  cc?: string[];

  @IsString()
  @MinLength(1)
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  subject!: string;

  @IsString()
  @MinLength(1)
  htmlMessage!: string;

  @IsString()
  @MinLength(1)
  @JSONSchema({ description: 'The message as plain text, for mail clients that do not show HTML' })
  message!: string;

  @RepeatedFormField()
  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  @JSONSchema(ATTACHMENT_IDS)
  attachmentIds?: string[];

  @IsUUID()
  @IsOptional()
  @JSONSchema({ description: "The id of the errand's email this one answers, so that it lands in the same thread" })
  replyTo?: string;
}

export class SupportMessageViewedInput {
  @IsBoolean()
  viewed!: boolean;
}

export class SupportSmsInput {
  @Matches(SWEDISH_MOBILE_NUMBER, { message: 'recipient must be a Swedish mobile number, as +467XXXXXXXX' })
  // A PTS test number: otherwise Swagger makes one up from the pattern, which may be someone's real number.
  @JSONSchema({ example: '+46701740605' })
  recipient!: string;

  @IsString()
  @MinLength(1)
  message!: string;
}

/** The text fields of a web message, to the e-service the errand came from; new files are the multipart parts `files`. */
export class SupportWebMessageInput {
  @IsString()
  @MinLength(1)
  message!: string;

  @RepeatedFormField()
  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  @JSONSchema(ATTACHMENT_IDS)
  attachmentIds?: string[];
}
