import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

import {
  EmployeeSize,
  EngagementRole,
  LegalEntity2,
  LEPostAddress,
  OrganizationEngagement,
  OrganizationEngagementRelation,
  OrganizationEngagements,
  OrganizationIdentity,
  PersonEngagement,
} from '@/data-contracts/legalentity/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

export class LegalEntityPostAddress implements Pick<LEPostAddress, 'address1' | 'postalCode' | 'city'> {
  @IsString()
  @IsOptional()
  address1?: string | null;
  @IsString()
  @IsOptional()
  postalCode?: string | null;
  @IsString()
  @IsOptional()
  city?: string | null;
}

export class LegalEntityEmployeeSize implements Pick<EmployeeSize, 'name'> {
  @IsString()
  @IsOptional()
  name?: string | null;
}

/** The parts of a LegalEntity record a handler needs. acounting* keeps LegalEntity's own spelling. */
export class LegalEntityProfile implements Pick<
  LegalEntity2,
  'name' | 'organizationNumber' | 'form' | 'acountingPeriodStart' | 'acountingPeriodEnded' | 'businessDescription'
> {
  @IsString()
  partyId!: string;
  @IsString()
  @IsOptional()
  name?: string | null;
  @IsString()
  @IsOptional()
  organizationNumber?: string | null;
  @IsString()
  @IsOptional()
  form?: string | null;
  @IsString()
  @IsOptional()
  acountingPeriodStart?: string | null;
  @IsString()
  @IsOptional()
  acountingPeriodEnded?: string | null;
  @ValidateNested()
  @Type(() => LegalEntityPostAddress)
  @IsOptional()
  postAddress?: LegalEntityPostAddress;
  @ValidateNested()
  @Type(() => LegalEntityEmployeeSize)
  @IsOptional()
  employeeSize?: LegalEntityEmployeeSize;
  @IsString()
  @IsOptional()
  businessDescription?: string | null;
}

export class LegalEntityProfileApiResponse implements ApiResponse<LegalEntityProfile> {
  @ValidateNested()
  @Type(() => LegalEntityProfile)
  data!: LegalEntityProfile;
  @IsString()
  message!: string;
}

export class LegalEntityIdentity implements OrganizationIdentity {
  @IsString()
  @IsOptional()
  code?: string | null;
  @IsString()
  @IsOptional()
  type?: string | null;
}

export class LegalEntityEngagementRelation implements OrganizationEngagementRelation {
  @IsString()
  @IsOptional()
  description?: string | null;
  @IsString()
  @IsOptional()
  code?: string | null;
  @IsString()
  @IsOptional()
  type?: string | null;
}

export class LegalEntityEngagement implements OrganizationEngagement {
  @IsString()
  @IsOptional()
  name?: string | null;
  @ValidateNested()
  @Type(() => LegalEntityIdentity)
  @IsOptional()
  identity?: LegalEntityIdentity;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LegalEntityEngagementRelation)
  @IsOptional()
  relations?: LegalEntityEngagementRelation[] | null;
  @IsString()
  @IsOptional()
  source?: string | null;
}

export class LegalEntityEngagements implements OrganizationEngagements {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LegalEntityEngagement)
  @IsOptional()
  engagements?: LegalEntityEngagement[] | null;
  @IsInt()
  @IsOptional()
  beneficialOwnershipMarking?: number | null;
}

export class LegalEntityEngagementsApiResponse implements ApiResponse<LegalEntityEngagements> {
  @ValidateNested()
  @Type(() => LegalEntityEngagements)
  data!: LegalEntityEngagements;
  @IsString()
  message!: string;
}

export class LegalEntityRole implements EngagementRole {
  @IsString()
  @IsOptional()
  description?: string | null;
  @IsString()
  @IsOptional()
  code?: string | null;
}

export class LegalEntityPersonEngagement implements Pick<PersonEngagement, 'organizationNumber' | 'name' | 'form'> {
  @IsString()
  @IsOptional()
  organizationNumber?: string | null;
  @IsString()
  @IsOptional()
  name?: string | null;
  @IsString()
  @IsOptional()
  form?: string | null;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LegalEntityRole)
  roles!: LegalEntityRole[];
}

export class LegalEntityPersonEngagementsApiResponse implements ApiResponse<LegalEntityPersonEngagement[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LegalEntityPersonEngagement)
  data!: LegalEntityPersonEngagement[];
  @IsString()
  message!: string;
}
