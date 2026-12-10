import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

const NOT_BLANK = /\S/;
const MIN_LENGTH = 2;
const MAX_LENGTH = 255;

/** Searches properties by designation or by address; exactly one of them is given. */
export class PropertySearchQuery {
  @IsString()
  @MinLength(MIN_LENGTH)
  @MaxLength(MAX_LENGTH)
  @Matches(NOT_BLANK, { message: 'designation must not be blank' })
  @IsOptional()
  @JSONSchema({ description: 'All or the start of a property designation, with or without the municipality, e.g. GRANLO 1:53' })
  designation?: string;

  @IsString()
  @MinLength(MIN_LENGTH)
  @MaxLength(MAX_LENGTH)
  @Matches(NOT_BLANK, { message: 'address must not be blank' })
  @IsOptional()
  @JSONSchema({ description: 'All or the start of a street address' })
  address?: string;
}
