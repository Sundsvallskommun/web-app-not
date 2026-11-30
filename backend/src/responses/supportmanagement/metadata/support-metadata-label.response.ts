import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { Label, Labels } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportLabelAttribute } from '@/responses/supportmanagement/support-label.response';

/** A node in the namespace's label tree. */
export class SupportMetadataLabel implements Label {
  @IsString()
  @IsOptional()
  id?: string;
  @IsNumber()
  @IsOptional()
  version?: number;
  @IsString()
  classification!: string;
  @IsString()
  @IsOptional()
  classificationDisplayName?: string;
  @IsString()
  @IsOptional()
  displayName?: string;
  @IsString()
  @IsOptional()
  resourcePath?: string;
  @IsString()
  resourceName!: string;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataLabel)
  @IsOptional()
  labels?: SupportMetadataLabel[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportLabelAttribute)
  @IsOptional()
  attributes?: SupportLabelAttribute[];
}

export class SupportMetadataLabels implements Labels {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportMetadataLabel)
  @IsOptional()
  labelStructure?: SupportMetadataLabel[];
}
