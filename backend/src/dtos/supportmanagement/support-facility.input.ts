import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { MAX_FACILITIES } from '@/config/facilities';

/** SupportManagement's limit on each parameter value. */
const VALUE_MAX_LENGTH = 3000;
const NOT_BLANK = /\S/;

interface Located {
  propertyDesignation?: unknown;
  lat?: unknown;
  lon?: unknown;
}

const hasCoordinates = (facility: Located): boolean => facility.lat !== undefined && facility.lon !== undefined;

/** A facility is found by search, which gives its property designation, or by a click on the map, which gives its coordinates - or both. */
export class SupportFacilityInput {
  // Checked when given, and required when the coordinates are not.
  @ValidateIf((facility: Located) => facility.propertyDesignation !== undefined || !hasCoordinates(facility))
  @IsDefined({ message: 'propertyDesignation is required unless lat and lon are given' })
  @IsString()
  @Matches(NOT_BLANK, { message: 'propertyDesignation must not be blank' })
  @MaxLength(VALUE_MAX_LENGTH)
  propertyDesignation?: string;

  @IsString()
  @MaxLength(VALUE_MAX_LENGTH)
  @IsOptional()
  street?: string;

  @IsString()
  @MaxLength(VALUE_MAX_LENGTH)
  @IsOptional()
  districtName?: string;

  // lat and lon go together: either both or neither.
  @ValidateIf((facility: Located) => facility.lat !== undefined || facility.lon !== undefined)
  @IsDefined({ message: 'lat is required when lon is given' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  @JSONSchema({ description: 'WGS84 latitude, decimal degrees' })
  lat?: number;

  @ValidateIf((facility: Located) => facility.lat !== undefined || facility.lon !== undefined)
  @IsDefined({ message: 'lon is required when lat is given' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  @JSONSchema({ description: 'WGS84 longitude, decimal degrees' })
  lon?: number;
}

/** The errand's complete list of facilities: what is left out is removed. */
export class SupportFacilitiesInput {
  @IsArray()
  @ArrayMaxSize(MAX_FACILITIES)
  @ValidateNested({ each: true })
  @Type(() => SupportFacilityInput)
  facilities!: SupportFacilityInput[];
}
