import { isAxiosError } from 'axios';

/** The reason given by the API, or a generic message when there is none. */
export function getApiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const message: unknown = err.response?.data?.message;
    if (Array.isArray(message)) return message.join(', '); // validation errors
    if (typeof message === 'string') return message;
  }
  return err instanceof Error ? err.message : String(err);
}
