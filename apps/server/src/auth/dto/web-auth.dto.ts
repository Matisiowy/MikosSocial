import { IsBoolean, IsOptional } from 'class-validator';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';

export class WebLoginDto extends LoginDto {
  @IsOptional()
  @IsBoolean()
  remember?: boolean;
}

export class WebRegisterDto extends RegisterDto {
  @IsOptional()
  @IsBoolean()
  remember?: boolean;
}
