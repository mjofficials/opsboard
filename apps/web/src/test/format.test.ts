import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { formatDate, formatDateTime } from '@/lib/utils';

describe('dates', () => {
  it('shows the day first', () => {
    expect(formatDate('2026-02-01T18:05:00')).toBe('01-02-2026');
    expect(formatDateTime('2026-02-01T18:05:00')).toBe('01-02-2026, 06:05 PM');
  });

  it.each([undefined, '', 'nonsense'])('shows Unknown for %j', (value) => {
    expect(formatDate(value)).toBe('Unknown');
  });
});

describe('error messages', () => {
  const apiError = (data: unknown) => {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError('Request failed', 'ERR', config, null, { data, status: 400, statusText: '', headers: {}, config });
  };

  it.each([
    [apiError({ message: 'Email already exists' }), 'Email already exists'],
    [apiError({ message: ['Name is required', 'Email is invalid'] }), 'Name is required, Email is invalid'],
    [apiError('<html>'), 'Request failed'],
    ['odd', 'odd'],
  ])('uses the reason from the API when there is one', (error, message) => {
    expect(getApiErrorMessage(error)).toBe(message);
  });
});
