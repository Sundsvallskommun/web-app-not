import { IsEnum, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { SupportMeasureStatus, SupportMeasureType } from '@/config/support-measures';
import { SHORT_TEXT_MAX_LENGTH } from '@/dtos/supportmanagement/text-lengths';

const NOT_BLANK = /\S/;
/** SupportManagement reads dates as date-times with an offset; a bare date is refused there. */
const DATE_TIME_WITH_OFFSET = /T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/;
const DESCRIPTION_MAX_LENGTH = 3000;

export class NewSupportMeasureInput {
  @IsEnum(SupportMeasureType)
  type!: SupportMeasureType;

  @IsString()
  @Matches(NOT_BLANK, { message: 'title must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  title!: string;

  @IsString()
  @MaxLength(DESCRIPTION_MAX_LENGTH)
  @IsOptional()
  description?: string;

  @IsEnum(SupportMeasureStatus)
  @IsOptional()
  @JSONSchema({ description: `Defaults to ${SupportMeasureStatus.ACTIVE}` })
  status?: SupportMeasureStatus;

  @IsISO8601({ strict: true })
  @Matches(DATE_TIME_WITH_OFFSET, { message: 'dueAt must be a date-time with an offset, e.g. 2026-12-31T00:00:00+01:00' })
  @IsOptional()
  dueAt?: string;

  /** AD username of the one who is to do it. */
  @IsString()
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  responsibleUser?: string;
}

/** Only the fields sent change. A text is cleared with "", but a due date cannot be removed once set. */
export class UpdateSupportMeasureInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'title must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  title?: string;

  @IsString()
  @MaxLength(DESCRIPTION_MAX_LENGTH)
  @IsOptional()
  description?: string;

  @IsEnum(SupportMeasureStatus)
  @IsOptional()
  status?: SupportMeasureStatus;

  @IsISO8601({ strict: true })
  @Matches(DATE_TIME_WITH_OFFSET, { message: 'dueAt must be a date-time with an offset, e.g. 2026-12-31T00:00:00+01:00' })
  @IsOptional()
  dueAt?: string;

  @IsString()
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  responsibleUser?: string;
}
