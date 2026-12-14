import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';

import { MetadataResponse } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

import { SupportMetadataCategory } from './support-metadata-category.response';
import { SupportMetadataContactReason } from './support-metadata-contact-reason.response';
import { SupportMetadataLabels } from './support-metadata-label.response';
import {
  SupportMetadataMeasureType,
  SupportMetadataNoteCategory,
  SupportMetadataOption,
  SupportMetadataStatementOutcome,
  SupportMetadataStatus,
} from './support-metadata-option.response';
import { SupportMetadataPhase } from './support-metadata-phase.response';

/** Everything SupportManagement has configured for the namespace: categories, labels, statuses, roles, … */
export class SupportMetadata implements MetadataResponse {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataCategory)
  @IsOptional()
  categories?: SupportMetadataCategory[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataOption)
  @IsOptional()
  externalIdTypes?: SupportMetadataOption[];
  @ValidateNested()
  @Type(() => SupportMetadataLabels)
  @IsOptional()
  labels?: SupportMetadataLabels;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataStatus)
  @IsOptional()
  statuses?: SupportMetadataStatus[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataOption)
  @IsOptional()
  roles?: SupportMetadataOption[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataOption)
  @IsOptional()
  attachmentPurposes?: SupportMetadataOption[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataMeasureType)
  @IsOptional()
  measureTypes?: SupportMetadataMeasureType[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataNoteCategory)
  @IsOptional()
  noteCategories?: SupportMetadataNoteCategory[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataOption)
  @IsOptional()
  decisionOutcomes?: SupportMetadataOption[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataStatementOutcome)
  @IsOptional()
  statementOutcomes?: SupportMetadataStatementOutcome[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataContactReason)
  @IsOptional()
  contactReasons?: SupportMetadataContactReason[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataPhase)
  @IsOptional()
  phases?: SupportMetadataPhase[];
}

export class SupportMetadataApiResponse implements ApiResponse<SupportMetadata> {
  @ValidateNested()
  @Type(() => SupportMetadata)
  data!: SupportMetadata;
  @IsString()
  message!: string;
}
