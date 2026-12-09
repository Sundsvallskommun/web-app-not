import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { ConversationType, Identifier, IdentifierTypeEnum } from '@/data-contracts/supportmanagement/data-contracts';

import { ATTACHMENT_IDS, RepeatedFormField } from './support-message.input';

const IDENTIFIER_MAX_LENGTH = 255;

const MESSAGE_ORDERS = ['asc', 'desc'] as const;

export class SupportConversationParticipantInput implements Identifier {
  @IsEnum(IdentifierTypeEnum)
  type!: IdentifierTypeEnum;

  @IsString()
  @MinLength(1)
  @MaxLength(IDENTIFIER_MAX_LENGTH)
  @JSONSchema({ description: 'An AD account name, or a partyId' })
  value!: string;
}

/** The conversation to find on the errand, or to start: `type` and `relationIds` say which, the rest is for a new one. */
export class SupportConversationInput {
  @IsString()
  @MinLength(1)
  topic!: string;

  @IsEnum(ConversationType)
  type!: ConversationType;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationParticipantInput)
  @IsOptional()
  participants?: SupportConversationParticipantInput[];

  // Required for INTERNAL: as in Draken, an internal conversation is held with the handler of a linked errand.
  @ValidateIf((input: SupportConversationInput) => input.type === ConversationType.INTERNAL || input.relationIds !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  // In lower case, so the same id in another case is neither a duplicate nor another relation.
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map((id: unknown) => (typeof id === 'string' ? id.toLowerCase() : id)) : value,
  )
  @JSONSchema({
    description: 'Ids of the relations the conversation is about, such as one to a linked errand; unique, and at least one for INTERNAL',
  })
  relationIds?: string[];
}

/** The text fields of a conversation message; new files are the multipart parts `files`. */
export class SupportConversationMessageInput {
  @IsString()
  @MinLength(1)
  content!: string;

  @IsUUID()
  @IsOptional()
  inReplyToMessageId?: string;

  @RepeatedFormField()
  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  @JSONSchema(ATTACHMENT_IDS)
  attachmentIds?: string[];
}

export class MarkConversationMessagesReadInput {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  messageIds!: string[];
}

/** Paged as SupportManagement pages messages, from 0, so the query and the page number that comes back agree. */
export class SupportConversationMessageListQuery {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  @JSONSchema({ description: 'From 0; defaults to 0' })
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  @JSONSchema({ description: "Defaults to SupportManagement's page size" })
  size?: number;

  @IsIn(MESSAGE_ORDERS)
  @IsOptional()
  @JSONSchema({ description: 'By when the message was written; defaults to desc, newest first' })
  // Written out, not derived from MESSAGE_ORDERS: only a plain union of strings reaches routing-controllers as String.
  direction?: 'asc' | 'desc';
}

export class SupportConversationReadCountQuery {
  @Transform(({ value }: { value: unknown }) => value === true || value === 'true')
  @IsBoolean()
  @IsOptional()
  @JSONSchema({ description: 'Count system messages too; defaults to false' })
  includeSystemMessages?: boolean;

  @IsUUID()
  @IsOptional()
  @JSONSchema({ description: 'Only this conversation' })
  conversationId?: string;
}
