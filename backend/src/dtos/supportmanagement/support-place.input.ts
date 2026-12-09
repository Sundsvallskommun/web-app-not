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

import { MAX_PLACES } from '@/config/places';

/** SupportManagement's limit on each parameter value. */
const VALUE_MAX_LENGTH = 3000;
const NOT_BLANK = /\S/;

interface Located {
  propertyDesignation?: unknown;
  lat?: unknown;
  lon?: unknown;
}

const hasCoordinates = (place: Located): boolean => place.lat !== undefined && place.lon !== undefined;

/** A place is found by search, which gives its property designation, or by a click on the map, which gives its coordinates - or both. */
export class SupportPlaceInput {
  // Checked when given, and required when the coordinates are not.
  @ValidateIf((place: Located) => place.propertyDesignation !== undefined || !hasCoordinates(place))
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
  @ValidateIf((place: Located) => place.lat !== undefined || place.lon !== undefined)
  @IsDefined({ message: 'lat is required when lon is given' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  @JSONSchema({ description: 'WGS84 latitude, decimal degrees' })
  lat?: number;

  @ValidateIf((place: Located) => place.lat !== undefined || place.lon !== undefined)
  @IsDefined({ message: 'lon is required when lat is given' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  @JSONSchema({ description: 'WGS84 longitude, decimal degrees' })
  lon?: number;
}

/** The errand's complete list of places: what is left out is removed. */
export class SupportPlacesInput {
  @IsArray()
  @ArrayMaxSize(MAX_PLACES)
  @ValidateNested({ each: true })
  @Type(() => SupportPlaceInput)
  places!: SupportPlaceInput[];
}
