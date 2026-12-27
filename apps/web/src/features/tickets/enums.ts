// Must match the TicketStatus and TicketPriority enums in apps/api/prisma/schema.prisma
export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "REVIEW", "RESOLVED", "CLOSED"] as const;

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
