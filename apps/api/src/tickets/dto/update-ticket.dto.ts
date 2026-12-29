import { PartialType } from '@nestjs/swagger';
import { CreateTicketDto } from './create-ticket.dto.js';

// Fields may be left out, but required ones such as the title cannot be set to null
export class UpdateTicketDto extends PartialType(CreateTicketDto, { skipNullProperties: false }) {}
