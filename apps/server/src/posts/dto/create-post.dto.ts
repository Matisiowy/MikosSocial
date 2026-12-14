import { Transform } from 'class-transformer';
import {
  IsString,
  Length,
  IsEnum,
  IsOptional,
} from 'class-validator';
import { Visibility } from '@prisma/client';

export class CreatePostDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 10000)
  content!: string;

  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;
}
