import { IsEnum } from 'class-validator';
import { ReactionType } from '@prisma/client';

export class SetReactionDto {
  @IsEnum(ReactionType)
  type!: ReactionType;
}
