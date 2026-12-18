import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { MatchReason, NamespaceConfig, NotCopyable, Priority, Warning, WarningType } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';
import { EnrichedSupportErrand } from '@/responses/supportmanagement/enriched-support-errand.response';
import { SupportMetadataLabel } from '@/responses/supportmanagement/metadata/support-metadata-label.response';
import { HandoverLabelSuggestion, HandoverNearestLabel } from '@/services/supportmanagement/handover-labels';

/** A namespace the errand can be handed over to. */
export class SupportHandoverTarget implements Pick<NamespaceConfig, 'namespace' | 'displayName'> {
  @IsString()
  namespace!: string;
  @IsString()
  displayName!: string;
}

export class SupportHandoverTargetListApiResponse implements ApiResponse<SupportHandoverTarget[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportHandoverTarget)
  data!: SupportHandoverTarget[];
  @IsString()
  message!: string;
}

export class SupportHandoverLabelSuggestion implements HandoverLabelSuggestion {
  @IsString()
  id!: string;
  @IsEnum(MatchReason)
  @IsOptional()
  matchReason?: MatchReason;
}

export class SupportHandoverNearestLabel implements HandoverNearestLabel {
  @IsString()
  id!: string;
  @IsArray()
  @IsString({ each: true })
  @JSONSchema({ description: 'Display names from the top of the labelTree down to the label' })
  displayNames!: string[];
}

/** What is copied to the new errand as it is. */
export class SupportHandoverCopied {
  @IsString()
  @IsOptional()
  title?: string;
  @IsEnum(Priority)
  @IsOptional()
  priority?: Priority;
  @IsInt()
  stakeholderCount!: number;
  @IsInt()
  externalTagCount!: number;
  @IsInt()
  attachmentCount!: number;
}

export class SupportHandoverNotCopyable implements NotCopyable {
  @IsString()
  @IsOptional()
  field?: string;
  @IsString()
  @IsOptional()
  reason?: string;
}

export class SupportHandoverWarning implements Warning {
  @IsEnum(WarningType)
  type!: WarningType;
  @IsString()
  @IsOptional()
  key?: string;
  @IsString()
  @IsOptional()
  detail?: string;
  @IsString()
  @IsOptional()
  value?: string;
}

/** How the errand would be handed over to the namespace, and what the handler can choose for the new errand. */
export class SupportHandoverPreview {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataLabel)
  @JSONSchema({ description: "The target namespace's categorization, below its root label if it has one" })
  labelTree!: SupportMetadataLabel[];
  @ValidateNested()
  @Type(() => SupportHandoverLabelSuggestion)
  @IsOptional()
  @JSONSchema({ description: 'The label in labelTree that matches the errand, to preselect; left out when none does' })
  suggestedLabel?: SupportHandoverLabelSuggestion;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportHandoverNearestLabel)
  @JSONSchema({ description: 'When no label matches: the nearest labels in labelTree, nearest first. Empty when one matches' })
  nearestLabels!: SupportHandoverNearestLabel[];
  @IsArray()
  @IsString({ each: true })
  @JSONSchema({ description: "The target namespace's contact reasons; choosing one is optional" })
  contactReasons!: string[];
  @IsString()
  @IsOptional()
  suggestedContactReason?: string;
  @ValidateNested()
  @Type(() => SupportHandoverCopied)
  copied!: SupportHandoverCopied;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportHandoverNotCopyable)
  notCopyable!: SupportHandoverNotCopyable[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportHandoverWarning)
  warnings!: SupportHandoverWarning[];
}

export class SupportHandoverPreviewApiResponse implements ApiResponse<SupportHandoverPreview> {
  @ValidateNested()
  @Type(() => SupportHandoverPreview)
  data!: SupportHandoverPreview;
  @IsString()
  message!: string;
}

/** The errand the target namespace created, or had already created for an earlier handover to it. */
export class SupportHandoverResult {
  @IsString()
  errandId!: string;
  @IsString()
  errandNumber!: string;
  @IsString()
  namespace!: string;
  @IsString()
  @IsOptional()
  relationId?: string;
  @IsBoolean()
  @JSONSchema({ description: 'Whether the message was written on the new errand; false when there was none or it failed' })
  messageSent!: boolean;
  @ValidateNested()
  @Type(() => EnrichedSupportErrand)
  @IsOptional()
  @JSONSchema({ description: "NOT's errand as it is once closed, with its new version; only when closeErrand was set" })
  closedErrand?: EnrichedSupportErrand;
}

export class SupportHandoverResultApiResponse implements ApiResponse<SupportHandoverResult> {
  @ValidateNested()
  @Type(() => SupportHandoverResult)
  data!: SupportHandoverResult;
  @IsString()
  message!: string;
}
