import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

import {
  AttachmentPurpose,
  DecisionOutcome,
  ExternalIdType,
  MeasureType,
  NoteCategory,
  Role,
  StatementOutcome,
  Status,
} from '@/data-contracts/supportmanagement/data-contracts';
import { IsNullable } from '@/utils/custom-validation-classes';

/**
 * A simple metadata option: roles, external id types, attachment purposes and decision outcomes have exactly
 * these fields, and the richer options extend it. (Subclasses without fields of their own get no swagger schema,
 * so those four use this class directly.)
 */
export class SupportMetadataOption implements Role, ExternalIdType, AttachmentPurpose, DecisionOutcome {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  name!: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  displayName?: string | null;
  @IsNumber()
  @IsNullable()
  @IsOptional()
  sortOrder?: number | null;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
}

export class SupportMetadataStatus extends SupportMetadataOption implements Status {
  @IsString()
  @IsNullable()
  @IsOptional()
  externalDisplayName?: string | null;
}

export class SupportMetadataStatementOutcome extends SupportMetadataOption implements StatementOutcome {
  @IsBoolean()
  @IsOptional()
  responded?: boolean;
}

/** A type of note, e.g. Möte. Its name is the key a note holds as its category. */
export class SupportMetadataNoteCategory implements NoteCategory {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  name?: string;
  @IsString()
  @IsNullable()
  @IsOptional()
  displayName?: string | null;
  @IsNumber()
  @IsNullable()
  @IsOptional()
  sortOrder?: number | null;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
}

export class SupportMetadataMeasureType extends SupportMetadataOption implements MeasureType {
  @IsString({ each: true })
  @IsOptional()
  measureGroups?: string[];
}
