import '@testing-library/jest-dom/vitest';
import { act, cleanup } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, vi } from 'vitest';

import { useAuthStore } from '@/store/useAuthStore';
import { fakeApi, unexpectedRequests } from './fakeApi';
import { goTo } from './navigation';

vi.mock('next/navigation', () => import('./navigation'));

// Browser features that jsdom does not have, but the UI components use
window.matchMedia = (query) => Object.assign(new EventTarget(), {
  matches: false, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
}) as MediaQueryList;
window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  goTo('/');
  fakeApi({});
});

afterEach(() => {
  act(() => { toast.dismiss(); });
  cleanup();
  expect(unexpectedRequests(), 'requests that the test did not plan for').toEqual([]);
});
