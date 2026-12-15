import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { DEFAULT_NOTES_PAGE_SIZE } from '@/config/support-notes';
import { SHORT_TEXT_MAX_LENGTH } from '@/dtos/supportmanagement/text-lengths';

const NOT_BLANK = /\S/;
const PARTICIPANTS_MAX = 100;

export class SupportNoteParticipantInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'name must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  name!: string;
}

export class NewSupportNoteInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'category must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @JSONSchema({ description: "One of the namespace's note categories, by name" })
  category!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'subject must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  subject!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'body must not be blank' })
  body!: string;

  @IsArray()
  @ArrayMaxSize(PARTICIPANTS_MAX)
  @ValidateNested({ each: true })
  @Type(() => SupportNoteParticipantInput)
  @IsOptional()
  participants?: SupportNoteParticipantInput[];
}

/** Send only what changes. Participants sent replace those the note has; an empty list removes them all. */
export class UpdateSupportNoteInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'category must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  category?: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'subject must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  subject?: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'body must not be blank' })
  @IsOptional()
  body?: string;

  @IsArray()
  @ArrayMaxSize(PARTICIPANTS_MAX)
  @ValidateNested({ each: true })
  @Type(() => SupportNoteParticipantInput)
  @IsOptional()
  participants?: SupportNoteParticipantInput[];
}

/** Paged as SupportManagement pages notes, from 1, so the query and the `_meta` that comes back agree. */
export class SupportNoteListQuery {
  @IsString()
  @IsOptional()
  @JSONSchema({ description: 'Only notes of this category' })
  category?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  @JSONSchema({ description: 'From 1; defaults to 1' })
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(DEFAULT_NOTES_PAGE_SIZE)
  @IsOptional()
  @JSONSchema({ description: `Defaults to ${String(DEFAULT_NOTES_PAGE_SIZE)}` })
  limit?: number;
}
