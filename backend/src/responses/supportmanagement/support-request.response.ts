import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { SupportRequestSystem } from '@/config/support-request';
import { ApiResponse } from '@/interfaces/api-service.interface';
import { SupportHandoverTarget } from '@/responses/supportmanagement/support-handover.response';

/** A namespace an uppdrag can go to: a handover target that has the uppdrag label, or a Casedata namespace. */
export class SupportRequestTarget extends SupportHandoverTarget {
  @IsEnum(SupportRequestSystem)
  @JSONSchema({
    description:
      'Where the errand is created. A Casedata errand (step one) takes only a description: no title, contact reason, stakeholders, places, attachments or message',
  })
  system!: SupportRequestSystem;
  @IsArray()
  @IsString({ each: true })
  @JSONSchema({ description: "The namespace's contact reasons; choosing one is optional. Always empty for Casedata" })
  contactReasons!: string[];
}

export class SupportRequestTargetListApiResponse implements ApiResponse<SupportRequestTarget[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportRequestTarget)
  data!: SupportRequestTarget[];
  @IsString()
  message!: string;
}

/** The errand an uppdrag created in the target namespace, and how much of the rest went through. */
export class SupportRequestResult {
  @IsString()
  errandId!: string;
  @IsOptional()
  @IsString()
  @JSONSchema({ description: 'Left out when the errand was created but could not be read back for its number' })
  errandNumber?: string;
  @IsString()
  namespace!: string;
  @IsOptional()
  @IsString()
  @JSONSchema({ description: 'Left out when the errand was created but could not be related to this one, so it is not listed here' })
  relationId?: string;
  @IsArray()
  @IsString({ each: true })
  @JSONSchema({ description: 'Ids of the chosen attachments that could not be copied; the errand was created without them' })
  failedAttachmentIds!: string[];
  @IsBoolean()
  @JSONSchema({ description: 'Whether the message was written on the new errand; false when there was none or it failed' })
  messageSent!: boolean;
}

export class SupportRequestResultApiResponse implements ApiResponse<SupportRequestResult> {
  @ValidateNested()
  @Type(() => SupportRequestResult)
  data!: SupportRequestResult;
  @IsString()
  message!: string;
}
