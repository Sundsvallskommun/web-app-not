import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { Measure } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';
import { IsNullable } from '@/utils/custom-validation-classes';

import { SupportErrandAttachment } from './support-attachment.response';

export class SupportMeasure implements Measure {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  responsibleUser?: string;
  @IsString()
  @IsOptional()
  type?: string;
  @IsString()
  @IsOptional()
  plannedStart?: string;
  @IsString()
  @IsOptional()
  plannedComplete?: string;
  @IsString()
  @IsOptional()
  executed?: string;
  @IsString()
  @IsOptional()
  addedByUser?: string;
  @IsString()
  @IsOptional()
  addedByRole?: string;
  @IsString()
  @IsOptional()
  goal?: string;
  @IsString()
  @IsOptional()
  description?: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  accept?: string | null;
  @IsString()
  @IsOptional()
  acceptMotivation?: string;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
  @IsString()
  @IsOptional()
  status?: string;
  @IsString()
  @IsOptional()
  title?: string;
  @IsString()
  @IsOptional()
  dueAt?: string;
  @IsString()
  @IsOptional()
  completedAt?: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  result?: string | null;
  @IsString()
  @IsOptional()
  resultText?: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  decisionId?: string | null;
  @IsString()
  @IsNullable()
  @IsOptional()
  statementId?: string | null;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportErrandAttachment)
  @IsOptional()
  attachments?: SupportErrandAttachment[];
  @IsString()
  @IsOptional()
  createdBy?: string;
  @IsString()
  @IsOptional()
  modifiedBy?: string;
  @IsNumber()
  @IsOptional()
  version?: number;
}

export class SupportMeasureListApiResponse implements ApiResponse<SupportMeasure[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMeasure)
  data!: SupportMeasure[];
  @IsString()
  message!: string;
}

/**
 * The version the errand has after a measure write. Every such write bumps it, so the client must keep it for its next
 * errand write, or that write is refused as stale.
 */
export class SupportErrandVersion {
  @IsNumber()
  errandVersion!: number;
}

export class SupportErrandVersionApiResponse implements ApiResponse<SupportErrandVersion> {
  @ValidateNested()
  @Type(() => SupportErrandVersion)
  data!: SupportErrandVersion;
  @IsString()
  message!: string;
}

export class SupportMeasureWritten extends SupportErrandVersion {
  @ValidateNested()
  @Type(() => SupportMeasure)
  measure!: SupportMeasure;
}

export class SupportMeasureWrittenApiResponse implements ApiResponse<SupportMeasureWritten> {
  @ValidateNested()
  @Type(() => SupportMeasureWritten)
  data!: SupportMeasureWritten;
  @IsString()
  message!: string;
}

export class SupportMeasureAttachmentCreated extends SupportErrandVersion {
  @IsString()
  id!: string;
}

export class SupportMeasureAttachmentCreatedApiResponse implements ApiResponse<SupportMeasureAttachmentCreated> {
  @ValidateNested()
  @Type(() => SupportMeasureAttachmentCreated)
  data!: SupportMeasureAttachmentCreated;
  @IsString()
  message!: string;
}
