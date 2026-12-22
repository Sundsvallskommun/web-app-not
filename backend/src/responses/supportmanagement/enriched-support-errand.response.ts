import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { ApiResponse } from '@/interfaces/api-service.interface';

import { SupportErrand } from './support-errand.response';
import { SupportPlace } from './support-place.response';
import { SupportStakeholder } from './support-stakeholder.response';

export class EnrichedSupportStakeholder extends SupportStakeholder {
  @IsString()
  @IsOptional()
  @JSONSchema({ description: 'Resolved from Citizen for PRIVATE and EMPLOYEE stakeholders; missing when the lookup fails' })
  personNumber?: string;
  @IsString()
  @IsOptional()
  @JSONSchema({
    description:
      "COMPANY and ENTERPRISE stakeholders: looked up in LegalEntity by party id on every read, and never saved. A sole trader's is the owner's personal number. Missing for one without party id, or when the lookup fails",
  })
  organizationNumber?: string;
  @IsString()
  @JSONSchema({
    description:
      'Identifies the stakeholder across reads of the errand, as SupportManagement gives stakeholders no id: made from the stakeholder as stored, so it changes when the stakeholder does. Identical stakeholders share a key',
  })
  stakeholderKey!: string;
}

/**
 * A single errand as returned to the frontend: its stakeholders carry their personal or organization numbers, and its
 * places are read from its parameters.
 */
export class EnrichedSupportErrand extends SupportErrand {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EnrichedSupportStakeholder)
  @IsOptional()
  declare stakeholders?: EnrichedSupportStakeholder[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportPlace)
  @IsOptional()
  @JSONSchema({ description: 'Read from the place parameters, always sent; change them through PUT /places' })
  places?: SupportPlace[];
}

export class EnrichedSupportErrandApiResponse implements ApiResponse<EnrichedSupportErrand> {
  @ValidateNested()
  @Type(() => EnrichedSupportErrand)
  data!: EnrichedSupportErrand;
  @IsString()
  message!: string;
}
