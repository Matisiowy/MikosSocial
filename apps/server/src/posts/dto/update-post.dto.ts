import { Transform } from 'class-transformer';
import {
  IsString,
  Length,
  IsEnum,
  ValidateIf,
} from 'class-validator';
import { Visibility } from '@prisma/client';

export class UpdatePostDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Length(1, 10000)
  content?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(Visibility)
  visibility?: Visibility;
}
