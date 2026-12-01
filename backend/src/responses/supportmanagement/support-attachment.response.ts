import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { ErrandAttachment, ErrandAttachmentChannelEnum, ErrandAttachmentPurpose } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportAttachmentPurpose implements ErrandAttachmentPurpose {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  name?: string;
  @IsString()
  @IsOptional()
  displayName?: string;
}

export class SupportErrandAttachment implements ErrandAttachment {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  fileName?: string;
  @IsString()
  @IsOptional()
  mimeType?: string;
  @IsNumber()
  @IsOptional()
  fileSize?: number;
  @IsEnum(ErrandAttachmentChannelEnum)
  @IsOptional()
  channel?: ErrandAttachmentChannelEnum;
  @IsNumber()
  @IsOptional()
  sequenceNumber?: number;
  @IsString()
  @IsOptional()
  received?: string;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
  @IsString()
  @IsOptional()
  hash?: string;
  @ValidateNested()
  @Type(() => SupportAttachmentPurpose)
  @IsOptional()
  purpose?: SupportAttachmentPurpose;
}

export class SupportAttachmentApiResponse implements ApiResponse<SupportErrandAttachment> {
  @ValidateNested()
  @Type(() => SupportErrandAttachment)
  data!: SupportErrandAttachment;
  @IsString()
  message!: string;
}

export class SupportAttachmentListApiResponse implements ApiResponse<SupportErrandAttachment[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportErrandAttachment)
  data!: SupportErrandAttachment[];
  @IsString()
  message!: string;
}

export class SupportAttachmentCreated {
  @IsString()
  id!: string;
}

export class SupportAttachmentCreatedApiResponse implements ApiResponse<SupportAttachmentCreated> {
  @ValidateNested()
  @Type(() => SupportAttachmentCreated)
  data!: SupportAttachmentCreated;
  @IsString()
  message!: string;
}
