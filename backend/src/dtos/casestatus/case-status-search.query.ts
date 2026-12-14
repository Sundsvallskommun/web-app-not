import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

const MIN_LENGTH = 2;
const MAX_LENGTH = 255;
/** CaseStatus refuses wildcards and control characters, and so must the blank. */
const SEARCHABLE = /^(?=.*\S)[^*\p{Cc}]+$/u;

export class CaseStatusSearchQuery {
  @IsString()
  @MinLength(MIN_LENGTH)
  @MaxLength(MAX_LENGTH)
  @Matches(SEARCHABLE, { message: 'query must not be blank or hold * or control characters' })
  @JSONSchema({ description: 'A whole errand number or property designation, e.g. NOT-26120001 or SUNDSVALL GRANLO 1:53' })
  query!: string;
}
