import { Transform } from 'class-transformer';
import {
  IsString,
  Length,
  IsUUID,
  IsOptional,
} from 'class-validator';

export class CreateCommentDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 2000)
  content!: string;

  @IsOptional()
  @IsUUID('4')
  parentId?: string;
}
