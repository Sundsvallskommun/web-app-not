import { IsString, Matches, MaxLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

const NOT_BLANK = /\S/;
const MAX_LENGTH = 255;

/** The errand to link with, as an errand search through CaseStatus found it; the backend looks it up again. */
export class NewErrandRelationInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'errandNumber must not be blank' })
  @MaxLength(MAX_LENGTH)
  @JSONSchema({ description: 'The errandNumber of the CaseStatus hit' })
  errandNumber!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'caseId must not be blank' })
  @MaxLength(MAX_LENGTH)
  @JSONSchema({ description: 'The caseId of the CaseStatus hit' })
  caseId!: string;
}
