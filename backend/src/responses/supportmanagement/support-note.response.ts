import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

import { ErrandNote, FindErrandNotesResponse, MetaData } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

export class SupportErrandNote implements ErrandNote {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  context?: string;
  @IsString()
  @IsOptional()
  role?: string;
  @IsString()
  @IsOptional()
  clientId?: string;
  @IsString()
  @IsOptional()
  partyId?: string;
  @IsString()
  @IsOptional()
  subject?: string;
  @IsString()
  @IsOptional()
  body?: string;
  @IsString()
  @IsOptional()
  caseId?: string;
  /** The writer's full name, as Draken writes it. */
  @IsString()
  @IsOptional()
  createdBy?: string;
  @IsString()
  @IsOptional()
  modifiedBy?: string;
  @IsString()
  @IsOptional()
  created?: string;
  @IsString()
  @IsOptional()
  modified?: string;
}

export class SupportNotesMeta implements MetaData {
  @IsInt()
  @IsOptional()
  page?: number;
  @IsInt()
  @IsOptional()
  limit?: number;
  @IsInt()
  @IsOptional()
  count?: number;
  @IsInt()
  @IsOptional()
  totalRecords?: number;
  @IsInt()
  @IsOptional()
  totalPages?: number;
}

export class SupportNotePage implements FindErrandNotesResponse {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportErrandNote)
  @IsOptional()
  notes?: SupportErrandNote[];
  @ValidateNested()
  @Type(() => SupportNotesMeta)
  @IsOptional()
  _meta?: SupportNotesMeta;
}

export class SupportNotePageApiResponse implements ApiResponse<SupportNotePage> {
  @ValidateNested()
  @Type(() => SupportNotePage)
  data!: SupportNotePage;
  @IsString()
  message!: string;
}

export class SupportNoteApiResponse implements ApiResponse<SupportErrandNote> {
  @ValidateNested()
  @Type(() => SupportErrandNote)
  data!: SupportErrandNote;
  @IsString()
  message!: string;
}

export class SupportNoteCreated {
  @IsString()
  id!: string;
}

export class SupportNoteCreatedApiResponse implements ApiResponse<SupportNoteCreated> {
  @ValidateNested()
  @Type(() => SupportNoteCreated)
  data!: SupportNoteCreated;
  @IsString()
  message!: string;
}
