import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { RegisterDto } from './register.dto.js';

export class ResetPasswordDto extends PickType(RegisterDto, ['password']) {
  @ApiProperty({ description: 'The token from the link in the email' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}
