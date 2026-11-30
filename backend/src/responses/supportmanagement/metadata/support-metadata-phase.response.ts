import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { Phase, PhaseTransition } from '@/data-contracts/supportmanagement/data-contracts';

export class SupportMetadataPhaseTransition implements PhaseTransition {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  targetPhaseId!: string;
  @IsString()
  @IsOptional()
  targetPhaseName?: string;
  @IsString()
  @IsOptional()
  targetPhaseDisplayName?: string;
  @IsString()
  @IsOptional()
  description?: string;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
}

export class SupportMetadataPhase implements Phase {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  name!: string;
  @IsString()
  @IsOptional()
  displayName?: string;
  @IsString()
  @IsOptional()
  description?: string;
  @IsNumber()
  @IsOptional()
  phaseOrder?: number;
  @IsString({ each: true })
  @IsOptional()
  allowedStatuses?: string[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataPhaseTransition)
  @IsOptional()
  transitions?: SupportMetadataPhaseTransition[];
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
}
