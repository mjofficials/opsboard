import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AppSidebar } from '@/components/app-sidebar';
import { AppTable } from '@/components/common/AppTable';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useAuthStore } from '@/store/useAuthStore';
import { currentPath, goTo } from './navigation';
import { BETA, person, renderPage, signIn } from './render';

describe('the main menu on a phone', () => {
  const { matchMedia } = window;
  beforeEach(() => {
    window.matchMedia = (query) => Object.assign(matchMedia(query), { matches: true });
    goTo('/dashboard');
  });
  afterEach(() => { window.matchMedia = matchMedia; });

  async function open() {
    signIn(person('OWNER', 'OWNER'));
    const ui = renderPage(<SidebarProvider><AppSidebar /><SidebarTrigger /></SidebarProvider>);
    await ui.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
    return { ui, menu: await screen.findByRole('dialog') };
  }
  const expectClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  it.each([['another page', 'Projects', '/projects'], ['the current page', 'Dashboard', '/dashboard']])(
    'closes after choosing %s', async (_, name, path) => {
      const { ui, menu } = await open();
      await ui.click(within(menu).getByRole('button', { name }));
      expect(currentPath()).toBe(path);
      await expectClosed();
    });

  it('closes after switching organization', async () => {
    const { ui, menu } = await open();
    await ui.click(within(menu).getByRole('button', { name: /Acme/ }));
    await ui.click(await screen.findByRole('menuitem', { name: /Beta/ }));
    expect(useAuthStore.getState().user?.organizationId).toBe(BETA);
    await expectClosed();
  });
});

it('a table column can be hidden on small screens, header and cells alike', () => {
  renderPage(<AppTable data={[{ note: 'Hello' }]} columns={[{ accessorKey: 'note', header: 'Note', meta: { className: 'max-md:hidden' } }]} />);
  expect(screen.getByRole('columnheader', { name: 'Note' })).toHaveClass('max-md:hidden');
  expect(screen.getByRole('cell', { name: 'Hello' })).toHaveClass('max-md:hidden');
});
