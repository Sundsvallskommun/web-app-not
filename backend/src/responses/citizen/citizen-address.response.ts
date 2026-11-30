import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

import { CitizenAddress } from '@/data-contracts/citizen/data-contracts';

export class CitizenAddressResponse implements CitizenAddress {
  @IsString()
  @IsOptional()
  status?: string | null;
  @IsString()
  @IsOptional()
  nrDate?: string | null;
  @IsString()
  @IsOptional()
  realEstateDescription?: string | null;
  @IsString()
  @IsOptional()
  co?: string | null;
  @IsString()
  @IsOptional()
  address?: string | null;
  @IsString()
  @IsOptional()
  addressArea?: string | null;
  @IsString()
  @IsOptional()
  addressNumber?: string | null;
  @IsString()
  @IsOptional()
  addressLetter?: string | null;
  @IsString()
  @IsOptional()
  appartmentNumber?: string | null;
  @IsString()
  @IsOptional()
  postalCode?: string | null;
  @IsString()
  @IsOptional()
  city?: string | null;
  @IsString()
  @IsOptional()
  county?: string | null;
  @IsString()
  @IsOptional()
  municipality?: string | null;
  @IsString()
  @IsOptional()
  country?: string | null;
  @IsBoolean()
  @IsOptional()
  emigrated?: boolean | null;
  @IsString()
  @IsOptional()
  addressType?: string | null;
  @IsNumber()
  @IsOptional()
  xCoordLocal?: number | null;
  @IsNumber()
  @IsOptional()
  yCoordLocal?: number | null;
}
