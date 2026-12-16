import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import {
  Communication,
  CommunicationAttachment,
  CommunicationCommunicationTypeEnum,
  CommunicationDirectionEnum,
} from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportCommunicationAttachment implements CommunicationAttachment {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  fileName?: string;
  @IsString()
  @IsOptional()
  mimeType?: string;
}

/** An email, SMS or web message on the errand, sent or received. */
export class SupportCommunication implements Communication {
  @IsString()
  @IsOptional()
  communicationID?: string;
  @IsString()
  @IsOptional()
  sender?: string;
  @IsString()
  @IsOptional()
  errandNumber?: string;
  @IsEnum(CommunicationDirectionEnum)
  @IsOptional()
  direction?: CommunicationDirectionEnum;
  @IsString()
  @IsOptional()
  messageBody?: string;
  @IsString()
  @IsOptional()
  htmlMessageBody?: string;
  @IsString()
  @IsOptional()
  sent?: string;
  @IsString()
  @IsOptional()
  subject?: string;
  @IsEnum(CommunicationCommunicationTypeEnum)
  @IsOptional()
  communicationType?: CommunicationCommunicationTypeEnum;
  @IsString()
  @IsOptional()
  target?: string;
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  recipients?: string[];
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  ccRecipients?: string[];
  @IsBoolean()
  @IsOptional()
  internal?: boolean;
  @IsBoolean()
  @IsOptional()
  viewed?: boolean;
  @IsObject()
  @IsOptional()
  @JSONSchema({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    description: 'Email headers by name (MESSAGE_ID, IN_REPLY_TO, REFERENCES), which tie an email thread together',
  })
  emailHeaders?: Record<string, string[]>;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportCommunicationAttachment)
  @IsOptional()
  communicationAttachments?: SupportCommunicationAttachment[];
}

export class SupportCommunicationListApiResponse implements ApiResponse<SupportCommunication[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportCommunication)
  data!: SupportCommunication[];
  @IsString()
  message!: string;
}
