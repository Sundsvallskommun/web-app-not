import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { Stakeholder } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportContactChannel } from '@/responses/supportmanagement/support-contact-channel.response';

import { SupportParameterInput } from './support-parameter.input';

export class SupportStakeholderInput implements Stakeholder {
  @IsString()
  @IsOptional()
  externalId?: string;
  @IsString()
  @IsOptional()
  externalIdType?: string;
  @IsString()
  @IsOptional()
  role?: string;
  @IsString()
  @IsOptional()
  city?: string;
  @IsString()
  @IsOptional()
  organizationName?: string;
  @IsString()
  @IsOptional()
  firstName?: string;
  @IsString()
  @IsOptional()
  lastName?: string;
  @IsString()
  @IsOptional()
  address?: string;
  @IsString()
  @IsOptional()
  careOf?: string;
  @IsString()
  @IsOptional()
  zipCode?: string;
  @IsString()
  @IsOptional()
  country?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportContactChannel)
  @IsOptional()
  contactChannels?: SupportContactChannel[];
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportParameterInput)
  @IsOptional()
  parameters?: SupportParameterInput[];
  @IsString()
  @IsOptional()
  @JSONSchema({
    description:
      "COMPANY and ENTERPRISE stakeholders: the organizationNumber the errand was read with, sent back. It tells the BFF a sole trader (a personal number) from a company without asking LegalEntity. Never saved as it is: a company's number becomes its organizationNumber parameter, and a sole trader's is dropped",
  })
  organizationNumber?: string;
}
