import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportFacility {
  @IsString()
  @IsOptional()
  propertyDesignation?: string;
  @IsString()
  @IsOptional()
  street?: string;
  @IsString()
  @IsOptional()
  districtName?: string;
  @IsNumber()
  @IsOptional()
  lat?: number;
  @IsNumber()
  @IsOptional()
  lon?: number;
}

export class SupportFacilitiesApiResponse implements ApiResponse<SupportFacility[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportFacility)
  data!: SupportFacility[];
  @IsString()
  message!: string;
}
