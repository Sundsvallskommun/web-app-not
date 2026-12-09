import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { EstateAddressResponse, EstateDesignationResponse } from '@/data-contracts/estateinfo/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

type PropertyFields = 'designation' | 'address' | 'districtname';

/** A property found by search. The field names are estate-info's own. */
export class PropertyHit implements Pick<EstateDesignationResponse, PropertyFields>, Pick<EstateAddressResponse, PropertyFields> {
  @IsString()
  @IsOptional()
  @JSONSchema({ description: 'With the municipality, e.g. SUNDSVALL GRANLO 1:53' })
  designation?: string;
  @IsString()
  @IsOptional()
  @JSONSchema({ description: 'Street address' })
  address?: string;
  @IsString()
  @IsOptional()
  districtname?: string;
}

export class PropertyHitsApiResponse implements ApiResponse<PropertyHit[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PropertyHit)
  data!: PropertyHit[];
  @IsString()
  message!: string;
}
