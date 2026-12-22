import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { ApiResponse } from '@/interfaces/api-service.interface';

import { SupportMeasure } from './support-measure.response';

/** One of the user's open to-dos, with what it takes to show and change it outside its errand. */
export class SupportTodo {
  @ValidateNested()
  @Type(() => SupportMeasure)
  measure!: SupportMeasure;
  @IsString()
  errandId!: string;
  @IsString()
  @IsOptional()
  errandNumber?: string;
  @IsString()
  @IsOptional()
  errandTitle?: string;
  @IsNumber()
  @JSONSchema({ description: "The errand's version as read, for If-Match on a write to the to-do" })
  errandVersion!: number;
}

export class SupportTodoListApiResponse implements ApiResponse<SupportTodo[]> {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupportTodo)
  data!: SupportTodo[];
  @IsString()
  message!: string;
}
