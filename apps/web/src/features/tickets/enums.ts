// Must match the TicketStatus and TicketPriority enums in apps/api/prisma/schema.prisma
export const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "REVIEW", "RESOLVED", "CLOSED"] as const;

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const TICKET_PRIORITY_CLASSES: Record<(typeof TICKET_PRIORITIES)[number], string> = {
  LOW: "bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600",
  MEDIUM: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900 dark:text-blue-200 dark:border-blue-800",
  HIGH: "bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900 dark:text-amber-200 dark:border-amber-800",
  URGENT: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900 dark:text-red-200 dark:border-red-800",
};
