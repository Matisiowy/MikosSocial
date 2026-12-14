import { IsString, Matches } from 'class-validator';
import { LinkIdentityDto } from './link-identity.dto.js';

export class ConfirmIdentityDto extends LinkIdentityDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  confirmationId!: string;
}
