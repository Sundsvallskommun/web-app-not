import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';

import { CaseStatusResponse } from '@/data-contracts/casestatus/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

/** An errand in any of the municipality's systems, as CaseStatus describes it. */
export class CaseStatus implements CaseStatusResponse {
  @IsString()
  @IsOptional()
  caseId?: string;
  @IsString()
  @IsOptional()
  externalCaseId?: string;
  @IsString()
  @IsOptional()
  caseType?: string;
  @IsString()
  @IsOptional()
  status?: string;
  @IsBoolean()
  @IsOptional()
  allowMessages?: boolean;
  @IsString()
  @IsOptional()
  externalStatus?: string;
  @IsString()
  @IsOptional()
  firstSubmitted?: string;
  @IsString()
  @IsOptional()
  lastStatusChange?: string;
  @IsString()
  @IsOptional()
  system?: string;
  @IsString()
  @IsOptional()
  namespace?: string;
  @IsString()
  @IsOptional()
  errandNumber?: string;
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  propertyDesignations?: string[];
}

export class CaseStatusListApiResponse implements ApiResponse<CaseStatus[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CaseStatus)
  data!: CaseStatus[];
  @IsString()
  message!: string;
}
