import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

import { ContactReason } from '@/data-contracts/supportmanagement/data-contracts';
import { IsNullable } from '@/utils/custom-validation-classes';

export class SupportMetadataContactReason implements ContactReason {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  reason!: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  displayName?: string | null;
  @IsNumber()
  @IsNullable()
  @IsOptional()
  sortOrder?: number | null;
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
