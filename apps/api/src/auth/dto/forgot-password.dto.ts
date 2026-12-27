import { PickType } from '@nestjs/swagger';
import { RegisterDto } from './register.dto.js';

export class ForgotPasswordDto extends PickType(RegisterDto, ['email']) {}
