// Must match the TicketStatus and TicketPriority enums in apps/api/prisma/schema.prisma
export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "REVIEW", "RESOLVED", "CLOSED"] as const;

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const TICKET_PRIORITY_CLASSES: Record<(typeof TICKET_PRIORITIES)[number], string> = {
  LOW: "bg-green-100 text-green-800 border-green-200",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200",
  HIGH: "bg-purple-100 text-purple-800 border-purple-200",
  URGENT: "bg-red-100 text-red-800 border-red-200",
};
