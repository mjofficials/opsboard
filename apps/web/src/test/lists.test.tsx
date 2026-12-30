import { act, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import ProjectWorkspacePage from '@/app/(dashboard)/projects/[projectId]/page';
import ProjectsPage from '@/app/(dashboard)/projects/page';
import { fakeApi } from './fakeApi';
import { goTo } from './navigation';
import { person, renderPage, signIn } from './render';

type Ui = ReturnType<typeof renderPage>;

async function choose(ui: Ui, filter: string, option: string) {
  await ui.click(screen.getByRole('combobox', { name: filter }));
  await ui.click(await screen.findByRole('option', { name: option }));
}

describe('projects', () => {
  const project = (name: string, status: string, changes = {}) => ({
    id: name, name, status, description: '', assignee: null, createdAt: '2026-12-01T12:00:00', ...changes,
  });
  const NAMES = ['Website', 'Mobile app', 'Intranet'];
  const shown = () => NAMES.filter((name) => screen.queryByRole('button', { name }));

  async function open() {
    fakeApi({
      'GET /projects': [
        project('Website', 'ACTIVE', { description: 'New landing page' }),
        project('Mobile app', 'ACTIVE', { assignee: { id: 'mia', name: 'Mia' } }),
        project('Intranet', 'ARCHIVED'),
      ],
    });
    signIn(person('ADMIN'));
    const ui = renderPage(<ProjectsPage />);
    await screen.findByRole('button', { name: 'Website' });
    return ui;
  }

  it.each([
    ['a name', ' mobile ', ['Mobile app']],
    ['a description', 'LANDING', ['Website']],
    ['an assignee', 'mia', ['Mobile app']],
  ])('can be searched by %s', async (_, text, expected) => {
    const ui = await open();
    await ui.type(screen.getByRole('searchbox', { name: 'Search projects' }), text);
    expect(shown()).toEqual(expected);
  });

  it('can be filtered by status, together with a search', async () => {
    const ui = await open();
    await choose(ui, 'Status', 'Active');
    expect(shown()).toEqual(['Website', 'Mobile app']);
    await ui.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'intranet');
    expect(shown()).toEqual([]);
    expect(screen.getByText('No results found.')).toBeInTheDocument();
  });
});

describe('tickets of a project', () => {
  const ticket = (title: string, status: string, priority: string, changes = {}) => ({
    id: title, title, status, priority, projectId: 'p1', description: '', assignee: null, createdAt: '2026-12-01T12:00:00', ...changes,
  });
  const TITLES = ['Fix login', 'Add logo', 'Old bug'];
  const shown = () => TITLES.filter((title) => screen.queryByText(title));

  beforeEach(() => goTo('/projects/p1'));

  async function open(routes = {}) {
    const api = fakeApi({
      'GET /projects/p1': { id: 'p1', name: 'Website', description: '' },
      'GET /tickets?projectId=p1': [
        ticket('Fix login', 'OPEN', 'URGENT', { description: 'Button is misaligned' }),
        ticket('Add logo', 'IN_PROGRESS', 'LOW', { assignee: { id: 'mia', name: 'Mia' } }),
        ticket('Old bug', 'CLOSED', 'URGENT'),
      ],
      'GET /users': [],
      ...routes,
    });
    signIn(person('ADMIN'));
    let ui!: Ui;
    await act(async () => {
      ui = renderPage(<Suspense><ProjectWorkspacePage params={Promise.resolve({ projectId: 'p1' })} /></Suspense>);
    });
    await screen.findByText('Fix login');
    return { ui, api };
  }

  it('loads only the tickets of this project', async () => {
    const { api } = await open();
    expect(api.sent('GET /tickets')).toEqual([]);
    expect(screen.getByText('Issues (3)')).toBeInTheDocument();
  });

  it.each([
    ['a title', 'LOGO', ['Add logo']],
    ['a description', 'misaligned', ['Fix login']],
    ['an assignee', 'mia', ['Add logo']],
  ])('can be searched by %s', async (_, text, expected) => {
    const { ui } = await open();
    await ui.type(screen.getByRole('searchbox', { name: 'Search tickets' }), text);
    expect(shown()).toEqual(expected);
  });

  it('can be filtered by status and priority together', async () => {
    const { ui } = await open();
    await choose(ui, 'Priority', 'Urgent');
    expect(shown()).toEqual(['Fix login', 'Old bug']);
    expect(screen.getByText('Issues (2 of 3)')).toBeInTheDocument();
    await choose(ui, 'Status', 'Closed');
    expect(shown()).toEqual(['Old bug']);
  });

  it('says so when no ticket matches', async () => {
    const { ui } = await open();
    await ui.type(screen.getByRole('searchbox', { name: 'Search tickets' }), 'nothing like this');
    expect(screen.getByText('No tickets match your search.')).toBeInTheDocument();
  });

  it('has a way back to the list from an open ticket, for phones', async () => {
    const { ui } = await open({
      'GET /tickets/Fix login': ticket('Fix login', 'OPEN', 'URGENT'),
      'GET /tickets/Fix login/comments': [],
    });
    expect(screen.queryByRole('link', { name: 'All tickets' })).not.toBeInTheDocument();
    await ui.click(screen.getByText('Fix login'));
    expect(await screen.findByRole('heading', { name: 'Fix login' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All tickets' })).toHaveAttribute('href', '/projects/p1');
  });
});
