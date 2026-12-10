import { IsNumber, IsOptional, IsString } from 'class-validator';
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
