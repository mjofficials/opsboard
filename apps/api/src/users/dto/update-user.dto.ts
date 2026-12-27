import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto.js';

// Passwords are deliberately not editable here: an admin must not be able to set
// another user's password, and this path does not hash.
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const)) {}
