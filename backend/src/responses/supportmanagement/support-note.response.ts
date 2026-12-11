import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

import { FindNotesResponse, MetaData, Note, NoteParticipant } from '@/data-contracts/supportmanagement/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

import { SupportErrandAttachment } from './support-attachment.response';

export class SupportNoteParticipant implements NoteParticipant {
  @IsString()
  name!: string;
  @IsString()
  @IsOptional()
  organizationName?: string;
  @IsString()
  @IsOptional()
  externalIdType?: string;
  @IsString()
  @IsOptional()
  externalId?: string;
  @IsString()
  @IsOptional()
  role?: string;
}

export class SupportNote implements Note {
  @IsString()
  @IsOptional()
  id?: string;
  @IsString()
  @IsOptional()
  role?: string;
  @IsString()
  @IsOptional()
  subject?: string;
  @IsString()
  @IsOptional()
  body?: string;
  @IsString()
  @IsOptional()
  category?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportNoteParticipant)
  @IsOptional()
  participants?: SupportNoteParticipant[];
  /** Files of the errand linked to the note, without their content. */
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportErrandAttachment)
  @IsOptional()
  attachments?: SupportErrandAttachment[];
  /** The writer's username. */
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
  /** Send it back as If-Match, quoted ("3"), to change or remove the note. */
  @IsInt()
  @IsOptional()
  version?: number;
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

export class SupportNotePage implements FindNotesResponse {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportNote)
  @IsOptional()
  notes?: SupportNote[];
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

export class SupportNoteApiResponse implements ApiResponse<SupportNote> {
  @ValidateNested()
  @Type(() => SupportNote)
  data!: SupportNote;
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
