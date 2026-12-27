import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CreateUserDto } from './create-user.dto.js';

// Passwords are deliberately not editable here: an admin must not be able to set
// another user's password, and this path does not hash.
export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password'] as const)) {
  @ApiPropertyOptional({ enum: Role, description: 'Role in your active organization' })
  @IsEnum(Role)
  @IsOptional()
  role?: Role;
}
