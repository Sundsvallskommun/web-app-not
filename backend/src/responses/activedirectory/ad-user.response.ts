import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';

import { OUChildren } from '@/data-contracts/activedirectory/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

/** The parts of an AD group member the frontend needs to list and pick administrators. */
export class AdUser implements Pick<OUChildren, 'displayName' | 'name' | 'guid'> {
  @IsString()
  @IsOptional()
  displayName?: string | null;
  @IsString()
  @IsOptional()
  name?: string | null;
  @IsString()
  @IsOptional()
  guid?: string | null;
}

export class AdUsersApiResponse implements ApiResponse<AdUser[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdUser)
  data!: AdUser[];
  @IsString()
  message!: string;
}
