import { ArrayUnique, IsArray, IsBoolean, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

const NOT_BLANK = /\S/;
const NAMESPACE_MAX_LENGTH = 255;
const CONTACT_REASON_MAX_LENGTH = 255;

/** The namespace to see how the errand would be handed over to. */
export class SupportHandoverPreviewInput {
  @IsString()
  @Matches(NOT_BLANK, { message: 'targetNamespace must not be blank' })
  @MaxLength(NAMESPACE_MAX_LENGTH)
  @JSONSchema({ description: 'One of the namespaces from GET /supportmanagement/handover/targets' })
  targetNamespace!: string;
}

/** What the handler chose for the errand that the namespace receiving it creates. */
export class SupportHandoverInput extends SupportHandoverPreviewInput {
  @IsBoolean()
  @JSONSchema({
    description:
      "Whether NOT's errand is closed, as when it is handed over from the Mer menu, or stays open with its status, as when an uppdrag is sent. Closing takes the errand's version in If-Match",
  })
  closeErrand!: boolean;

  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  @JSONSchema({
    description:
      "Ids of labels in the target's labelTree from the preview, usually the one picked; SupportManagement adds their ancestors. May be empty",
  })
  labelIds!: string[];

  @IsString()
  @Matches(NOT_BLANK, { message: 'contactReason must not be blank' })
  @MaxLength(CONTACT_REASON_MAX_LENGTH)
  @IsOptional()
  @JSONSchema({ description: "One of the preview's contactReasons" })
  contactReason?: string;

  @IsString()
  @Matches(NOT_BLANK, { message: 'message must not be blank' })
  @IsOptional()
  @JSONSchema({ description: 'Written to the receiving handler, in an internal conversation on the new errand' })
  message?: string;
}
