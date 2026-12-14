import {
  IsString,
  IsOptional,
  IsIn,
  IsUrl,
  Length,
  MaxLength,
  Matches,
  ValidateIf,
} from 'class-validator';

export class UpdateProfileDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Length(1, 64)
  @Matches(/\S/)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string | null;

  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
  })
  @MaxLength(500)
  website?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['PUBLIC', 'FRIENDS', 'PRIVATE'])
  visibility?: 'PUBLIC' | 'FRIENDS' | 'PRIVATE';

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['PUBLIC', 'FRIENDS', 'PRIVATE'])
  friendsVisibility?: 'PUBLIC' | 'FRIENDS' | 'PRIVATE';
}
