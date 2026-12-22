import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { RelationDirection } from '@/config/relations';
import { ResourceIdentifier } from '@/data-contracts/relations/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';
import { CaseStatus } from '@/responses/casestatus/case-status.response';

/** An errand as Relations names it: its id in the service that holds it. */
export class RelationResource implements ResourceIdentifier {
  @IsString()
  resourceId!: string;
  @IsString()
  type!: string;
  @IsString()
  service!: string;
  @IsString()
  @IsOptional()
  namespace?: string;
}

/** A relation between this errand and another, seen from this errand. */
export class ErrandRelation {
  @IsString()
  id!: string;
  @IsString()
  @JSONSchema({ description: 'LINK for one a handler made; others, such as REFERRED_FROM or HANDOVER, come from the systems' })
  type!: string;
  @IsEnum(RelationDirection)
  direction!: RelationDirection;
  @IsBoolean()
  @JSONSchema({ description: 'Only a LINK this errand made can be removed here' })
  removable!: boolean;
  @IsString()
  @IsOptional()
  created?: string;
  @ValidateNested()
  @Type(() => RelationResource)
  @JSONSchema({ description: 'The errand at the other end' })
  related!: RelationResource;
  @ValidateNested()
  @Type(() => CaseStatus)
  @IsOptional()
  @JSONSchema({ description: 'The other errand as CaseStatus shows it; left out when it cannot be read or is not one NOT shows' })
  relatedErrand?: CaseStatus;
  @IsString()
  @IsOptional()
  @JSONSchema({
    description: "The other errand's title, when it is a SupportManagement or Casedata errand NOT shows; a Casedata errand's caseMeaning",
  })
  relatedTitle?: string;
  @IsString()
  @IsOptional()
  @JSONSchema({
    description:
      "The other errand's status code in its namespace (e.g. NEW), when it is a SupportManagement errand NOT shows; NEW for a Casedata errand that has just come in",
  })
  relatedStatus?: string;
  @IsString()
  @IsOptional()
  @JSONSchema({ description: "The display name of a Casedata errand's case type (e.g. Övrigt), or its code when Casedata has none" })
  relatedCaseType?: string;
}

export class ErrandRelationListApiResponse implements ApiResponse<ErrandRelation[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ErrandRelation)
  data!: ErrandRelation[];
  @IsString()
  message!: string;
}

export class ErrandRelationApiResponse implements ApiResponse<ErrandRelation> {
  @ValidateNested()
  @Type(() => ErrandRelation)
  data!: ErrandRelation;
  @IsString()
  message!: string;
}
