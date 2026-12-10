import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportPlace {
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

export class SupportPlacesApiResponse implements ApiResponse<SupportPlace[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportPlace)
  data!: SupportPlace[];
  @IsString()
  message!: string;
}
