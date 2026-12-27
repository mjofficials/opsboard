import { PickType } from '@nestjs/swagger';
import { RegisterDto } from './register.dto.js';

export class EmailDto extends PickType(RegisterDto, ['email']) {}
