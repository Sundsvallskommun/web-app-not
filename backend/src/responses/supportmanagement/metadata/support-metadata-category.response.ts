import { Type as TransformType } from 'class-transformer';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { Category, Type } from '@/data-contracts/supportmanagement/data-contracts';
import { IsNullable } from '@/utils/custom-validation-classes';

export class SupportMetadataCategoryType implements Type {
  @IsString()
  name!: string;
  @IsString()
  @IsOptional()
  displayName?: string;
  @IsString()
  @IsOptional()
  escalationEmail?: string;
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

export class SupportMetadataCategory implements Category {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  name?: string;
  @IsString()
  @IsOptional()
  displayName?: string;
  @IsNumber()
  @IsNullable()
  @IsOptional()
  sortOrder?: number | null;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsArray()
  @ValidateNested({ each: true })
  @TransformType(() => SupportMetadataCategoryType)
  @IsOptional()
  types?: SupportMetadataCategoryType[];
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
}
