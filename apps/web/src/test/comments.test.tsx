import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TicketCommentsSection } from '@/features/tickets-comments/components/TicketCommentsSection';
import type { UserRole } from '@/features/auth/types';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

const LIST = 'GET /tickets/t1/comments';
const comments = [
  { id: 'c2', ticketId: 't1', userId: 'olga', comment: 'From Olga', createdAt: '2026-12-27T15:00:00', user: { name: 'Olga' } },
  { id: 'c1', ticketId: 't1', userId: 'me', comment: 'From me', createdAt: '2026-12-27T09:05:00', user: { name: 'Me' } },
];

async function openTicket(role: UserRole) {
  signIn(person(role));
  const ui = renderPage(<TicketCommentsSection ticketId="t1" />);
  await screen.findByText('From me');
  return ui;
}

describe('comments', () => {
  it.each([
    ['OWNER', 1, 2],
    ['ADMIN', 1, 2],
    ['MEMBER', 1, 1],
    ['VIEWER', 0, 0],
  ] as const)('lets a %s edit %i and delete %i of two', async (role, canEdit, canDelete) => {
    fakeApi({ [LIST]: comments });
    await openTicket(role);

    expect(screen.queryAllByRole('button', { name: 'Edit comment' })).toHaveLength(canEdit);
    expect(screen.queryAllByRole('button', { name: 'Delete comment' })).toHaveLength(canDelete);
    expect(screen.queryAllByPlaceholderText(/Add a comment/)).toHaveLength(role === 'VIEWER' ? 0 : 1);
  });

  it('shows the oldest first, with date and time', async () => {
    fakeApi({ [LIST]: comments });
    await openTicket('MEMBER');

    expect(screen.getAllByText(/^From/).map((element) => element.textContent)).toEqual(['From me', 'From Olga']);
    expect(screen.getByText('27-12-2026, 09:05 AM')).toBeVisible();
  });

  it('adds a comment', async () => {
    const api = fakeApi({ [LIST]: comments, 'POST /ticket-comments': {} });
    const ui = await openTicket('MEMBER');
    const input = screen.getByPlaceholderText(/Add a comment/);
    await ui.type(input, '  Hello  ');
    await ui.click(screen.getByRole('button', { name: 'Send comment' }));

    await waitFor(() => expect(input).toHaveValue(''));
    expect(api.sent('POST /ticket-comments')).toMatchObject([{ body: { ticketId: 't1', comment: 'Hello' } }]);
    await waitFor(() => expect(api.sent(LIST)).toHaveLength(2));
  });

  it('saves an edited comment', async () => {
    const api = fakeApi({ [LIST]: comments, 'PATCH /ticket-comments/c1': {} });
    const ui = await openTicket('MEMBER');
    await ui.click(screen.getByRole('button', { name: 'Edit comment' }));
    await ui.type(screen.getByDisplayValue('From me'), ' again');
    await ui.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Comment updated')).toBeInTheDocument();
    expect(api.sent('PATCH /ticket-comments/c1')).toMatchObject([{ body: { comment: 'From me again' } }]);
  });

  it('keeps the text when saving fails', async () => {
    fakeApi({ [LIST]: comments, 'PATCH /ticket-comments/c1': fail(500, 'Server error') });
    const ui = await openTicket('MEMBER');
    await ui.click(screen.getByRole('button', { name: 'Edit comment' }));
    await ui.type(screen.getByDisplayValue('From me'), ' again');
    await ui.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Server error')).toBeInTheDocument();
    expect(screen.getByDisplayValue('From me again')).toBeEnabled();
  });

  it('deletes only after confirming', async () => {
    const api = fakeApi({ [LIST]: comments, 'DELETE /ticket-comments/c1': {} });
    const ui = await openTicket('MEMBER');
    await ui.click(screen.getByRole('button', { name: 'Delete comment' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(api.sent('DELETE /ticket-comments/c1')).toEqual([]);

    await ui.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Comment deleted')).toBeInTheDocument();
    expect(api.sent('DELETE /ticket-comments/c1')).toHaveLength(1);
  });
});
