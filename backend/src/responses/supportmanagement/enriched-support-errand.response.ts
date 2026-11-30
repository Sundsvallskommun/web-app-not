import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { ApiResponse } from '@/interfaces/api-service.interface';

import { SupportErrand } from './support-errand.response';
import { SupportStakeholder } from './support-stakeholder.response';

export class EnrichedSupportStakeholder extends SupportStakeholder {
  @IsString()
  @IsOptional()
  @JSONSchema({ description: 'Resolved from Citizen for PRIVATE and EMPLOYEE stakeholders; missing when the lookup fails' })
  personNumber?: string;
}

/** A single errand as returned to the frontend: its person stakeholders carry their personal numbers. */
export class EnrichedSupportErrand extends SupportErrand {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EnrichedSupportStakeholder)
  @IsOptional()
  declare stakeholders?: EnrichedSupportStakeholder[];
}

export class EnrichedSupportErrandApiResponse implements ApiResponse<EnrichedSupportErrand> {
  @ValidateNested()
  @Type(() => EnrichedSupportErrand)
  data!: EnrichedSupportErrand;
  @IsString()
  message!: string;
}
