import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ConfirmPaymentDto {
  @ApiProperty({ description: 'razorpay_payment_id from the payment window' })
  @IsString()
  @IsNotEmpty()
  paymentId!: string;

  @ApiProperty({ description: 'razorpay_signature from the payment window' })
  @IsString()
  @IsNotEmpty()
  signature!: string;
}
