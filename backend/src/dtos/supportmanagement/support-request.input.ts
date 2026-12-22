import { ArrayUnique, IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, Min } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { SupportHandoverPreviewInput } from './support-handover.input';
import { SHORT_TEXT_MAX_LENGTH } from './text-lengths';

const NOT_BLANK = /\S/;

/** An uppdrag to another namespace: the errand it creates there, and what of NOT's errand goes with it. Its categorization is fixed. */
export class SupportRequestInput extends SupportHandoverPreviewInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'title must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @JSONSchema({ description: "The new errand's title, naming what the verksamhet should do" })
  title!: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'description must not be blank' })
  @IsOptional()
  @JSONSchema({ description: "The new errand's description; left out, the errand's own is copied" })
  description?: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'contactReason must not be blank' })
  @MaxLength(SHORT_TEXT_MAX_LENGTH)
  @IsOptional()
  @JSONSchema({ description: "One of the target's contactReasons from GET /supportmanagement/support-requests/targets" })
  contactReason?: string;

  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @JSONSchema({
    description:
      "Positions in the errand's stakeholders of those copied to the new errand. The positions are those of the errand version sent in If-Match",
  })
  stakeholderIndexes!: number[];

  @IsBoolean()
  @JSONSchema({ description: "Whether the errand's places go with it, as they are in the errand version sent in If-Match" })
  includePlaces!: boolean;

  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  @JSONSchema({ description: "Ids of the errand's attachments copied to the new errand" })
  attachmentIds!: string[];

  @IsString()
  @Matches(NOT_BLANK, { message: 'message must not be blank' })
  @IsOptional()
  @JSONSchema({ description: 'Written to the receiving handler, in an internal conversation on the new errand held with the relation' })
  message?: string;
}
