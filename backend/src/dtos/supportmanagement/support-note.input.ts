import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { DEFAULT_NOTE_SUBJECT, DEFAULT_NOTES_PAGE_SIZE, SupportNoteType } from '@/config/support-notes';

const NOT_BLANK = /\S/;
const SUBJECT_MAX_LENGTH = 255;

export class NewSupportNoteInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'body must not be blank' })
  body!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'subject must not be blank' })
  @MaxLength(SUBJECT_MAX_LENGTH)
  @IsOptional()
  @JSONSchema({ description: `Defaults to "${DEFAULT_NOTE_SUBJECT}"` })
  subject?: string;

  @IsEnum(SupportNoteType)
  @IsOptional()
  @JSONSchema({ description: `Defaults to ${SupportNoteType.INTERNAL}` })
  noteType?: SupportNoteType;

  /** The party the note is about, typically the errand's primary stakeholder. */
  @IsUUID()
  @IsOptional()
  partyId?: string;
}

export class UpdateSupportNoteInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'body must not be blank' })
  body!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'subject must not be blank' })
  @MaxLength(SUBJECT_MAX_LENGTH)
  @IsOptional()
  @JSONSchema({ description: 'Left out keeps the subject the note has' })
  subject?: string;
}

/** Paged as SupportManagement pages notes, from 1, so the query and the `_meta` that comes back agree. */
export class SupportNoteListQuery {
  // Written out as a template literal, not SupportNoteType nor an alias of it: see SupportNoteTypeValue for why.
  @IsEnum(SupportNoteType)
  @IsOptional()
  @JSONSchema({ description: `Defaults to ${SupportNoteType.INTERNAL}` })
  noteType?: `${SupportNoteType}`;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  @JSONSchema({ description: 'From 1; defaults to 1' })
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  @JSONSchema({ description: `Defaults to ${String(DEFAULT_NOTES_PAGE_SIZE)}` })
  limit?: number;
}
