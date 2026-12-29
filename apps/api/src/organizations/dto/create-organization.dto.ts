import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// The plan is left out on purpose: people must not be able to choose their own
export class CreateOrganizationDto {
  @ApiProperty({ description: 'The name of the organization' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'The logo path of the organization', required: false })
  @IsString()
  @IsOptional()
  logoPath?: string;

  @ApiProperty({ description: 'The billing email of the organization', required: false })
  @IsString()
  @IsOptional()
  billingEmail?: string;
}
