import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import {
  Attachment,
  Conversation,
  ConversationReadByCount,
  ConversationType,
  Identifier,
  IdentifierTypeEnum,
  KeyValues,
  Message,
  MessageTypeEnum,
  PageMessage,
  PartReadByCountEntry,
  ReadBy,
  ReadByCountEntry,
} from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportConversationIdentifier implements Identifier {
  @IsEnum(IdentifierTypeEnum)
  type!: IdentifierTypeEnum;
  @IsString()
  value!: string;
}

export class SupportConversationMetadata implements KeyValues {
  @IsString()
  @IsOptional()
  key?: string;
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  values?: string[];
}

export class SupportConversation implements Conversation {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  topic?: string;
  @IsEnum(ConversationType)
  @IsOptional()
  type?: ConversationType;
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  relationIds?: string[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationIdentifier)
  @IsOptional()
  participants?: SupportConversationIdentifier[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationMetadata)
  @IsOptional()
  metadata?: SupportConversationMetadata[];
}

export class SupportConversationListApiResponse implements ApiResponse<SupportConversation[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversation)
  data!: SupportConversation[];
  @IsString()
  message!: string;
}

export class SupportConversationApiResponse implements ApiResponse<SupportConversation> {
  @ValidateNested()
  @Type(() => SupportConversation)
  data!: SupportConversation;
  @IsString()
  message!: string;
}

export class SupportConversationCreated {
  @IsString()
  id!: string;
}

export class SupportConversationCreatedApiResponse implements ApiResponse<SupportConversationCreated> {
  @ValidateNested()
  @Type(() => SupportConversationCreated)
  data!: SupportConversationCreated;
  @IsString()
  message!: string;
}

export class SupportConversationReadBy implements ReadBy {
  @ValidateNested()
  @Type(() => SupportConversationIdentifier)
  @IsOptional()
  identifier?: SupportConversationIdentifier;
  @IsString()
  @IsOptional()
  readAt?: string;
}

export class SupportConversationAttachment implements Attachment {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  fileName?: string;
  @IsNumber()
  @IsOptional()
  fileSize?: number;
  @IsString()
  @IsOptional()
  mimeType?: string;
  @IsString()
  @IsOptional()
  hash?: string;
  @IsString()
  @IsOptional()
  created?: string;
}

export class SupportConversationMessage implements Message {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  inReplyToMessageId?: string;
  @IsString()
  @IsOptional()
  created?: string;
  @ValidateNested()
  @Type(() => SupportConversationIdentifier)
  @IsOptional()
  createdBy?: SupportConversationIdentifier;
  @IsString()
  @IsOptional()
  content?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationReadBy)
  @IsOptional()
  readBy?: SupportConversationReadBy[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationAttachment)
  @IsOptional()
  attachments?: SupportConversationAttachment[];
  @IsEnum(MessageTypeEnum)
  @IsOptional()
  type?: MessageTypeEnum;
  @IsString()
  @IsOptional()
  @JSONSchema({
    description:
      "The writer's name from Citizen, when written by a person (partyId) who is not a stakeholder, such as one writing for an " +
      'organization, or from Employee, when written by another handler (adAccount) than the signed-in one; left out for a ' +
      'stakeholder, the signed-in handler, a protected identity, and when not found',
  })
  senderName?: string;
}

/** A page of messages; `number` counts from 0. */
export class SupportConversationMessagePage implements PageMessage {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationMessage)
  @IsOptional()
  content?: SupportConversationMessage[];
  @IsNumber()
  @IsOptional()
  number?: number;
  @IsNumber()
  @IsOptional()
  size?: number;
  @IsNumber()
  @IsOptional()
  numberOfElements?: number;
  @IsNumber()
  @IsOptional()
  totalElements?: number;
  @IsNumber()
  @IsOptional()
  totalPages?: number;
  @IsBoolean()
  @IsOptional()
  first?: boolean;
  @IsBoolean()
  @IsOptional()
  last?: boolean;
  @IsBoolean()
  @IsOptional()
  empty?: boolean;
}

export class SupportConversationMessagePageApiResponse implements ApiResponse<SupportConversationMessagePage> {
  @ValidateNested()
  @Type(() => SupportConversationMessagePage)
  data!: SupportConversationMessagePage;
  @IsString()
  message!: string;
}

export class SupportReadByCountEntry implements ReadByCountEntry {
  @ValidateNested()
  @Type(() => SupportConversationIdentifier)
  @IsOptional()
  identifier?: SupportConversationIdentifier;
  @IsNumber()
  @IsOptional()
  count?: number;
}

export class SupportPartReadByCountEntry implements PartReadByCountEntry {
  @IsString()
  @IsOptional()
  part?: string;
  @IsNumber()
  @IsOptional()
  count?: number;
}

export class SupportConversationReadCount implements ConversationReadByCount {
  @IsString()
  @IsOptional()
  conversationId?: string;
  @IsNumber()
  @IsOptional()
  messageCount?: number;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportReadByCountEntry)
  @IsOptional()
  readByCount?: SupportReadByCountEntry[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportPartReadByCountEntry)
  @IsOptional()
  readByPartCount?: SupportPartReadByCountEntry[];
}

export class SupportConversationReadCountListApiResponse implements ApiResponse<SupportConversationReadCount[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportConversationReadCount)
  data!: SupportConversationReadCount[];
  @IsString()
  message!: string;
}
