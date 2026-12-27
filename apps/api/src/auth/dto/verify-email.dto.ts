import { PickType } from '@nestjs/swagger';
import { ResetPasswordDto } from './reset-password.dto.js';

export class VerifyEmailDto extends PickType(ResetPasswordDto, ['token']) {}
