import { IsInt, IsOptional, IsUUID } from 'class-validator';

import { ErrandLabel } from '@/data-contracts/supportmanagement/data-contracts';

/**
 * A label is set on an errand by id, optionally with the version it was read at (SupportManagement answers a stale
 * version with 412). Every other label field is read-only, and sending the whole label would flood the logs.
 */
export class SupportLabelInput implements Pick<ErrandLabel, 'id' | 'version'> {
  @IsUUID()
  id!: string;

  @IsInt()
  @IsOptional()
  version?: number;
}
