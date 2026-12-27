import { clsx, type ClassValue } from "clsx"
import dayjs from "dayjs"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function toTitleCase(s: string) {
  return s
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/(^\w|\s\w)/g, m => m.toUpperCase());
}
function format(date: string | undefined, pattern: string) {
  const parsed = dayjs(date ?? null)
  return parsed.isValid() ? parsed.format(pattern) : 'Unknown'
}

export const formatDate = (date?: string) => format(date, 'DD-MM-YYYY')

export const formatDateTime = (date?: string) => format(date, 'DD-MM-YYYY, hh:mm A')
