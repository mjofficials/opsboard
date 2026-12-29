import { useSyncExternalStore } from 'react';

/** Stands in for next/navigation: remembers the address, but opens no pages. */
let address = '/';
const listeners = new Set<() => void>();

export function goTo(next: string) {
  address = next;
  window.history.replaceState(null, '', next); // some code reads window.location
  listeners.forEach((listener) => listener());
}

export const currentPath = () => address.split('?')[0];

const router = { push: goTo, replace: goTo, refresh: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} };

const useAddress = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => address);

export const useRouter = () => router;
export const usePathname = () => useAddress().split('?')[0];
export const useSearchParams = () => new URLSearchParams(useAddress().split('?')[1]);
/** Only the pages under /projects/[projectId] have one. */
export const useParams = () => {
  const projectId = useAddress().match(/^\/projects\/([^/?]+)/)?.[1];
  return projectId ? { projectId } : {};
};
