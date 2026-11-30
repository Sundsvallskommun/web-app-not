import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { CitizenExtended } from '@/data-contracts/citizen/data-contracts';
import { ApiResponse } from '@/interfaces/api-service.interface';

import { CitizenAddressResponse } from './citizen-address.response';

export class PersonSearchResult implements Pick<CitizenExtended, 'givenname' | 'lastname' | 'addresses'> {
  @IsString()
  partyId!: string;
  @IsString()
  @IsOptional()
  givenname?: string | null;
  @IsString()
  @IsOptional()
  lastname?: string | null;
  @IsBoolean()
  @JSONSchema({ description: 'The person has protected personal data; addresses is then always empty' })
  protectedIdentity!: boolean;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CitizenAddressResponse)
  addresses!: CitizenAddressResponse[];
}

export class PersonSearchApiResponse implements ApiResponse<PersonSearchResult> {
  @ValidateNested()
  @Type(() => PersonSearchResult)
  data!: PersonSearchResult;
  @IsString()
  message!: string;
}
