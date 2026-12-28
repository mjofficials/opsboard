import { existsSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ProjectsPage from '@/app/(dashboard)/projects/page';
import NotFound from '@/app/not-found';
import { organizationLogo } from '@/lib/organizationLogo';
import { fail, fakeApi } from './fakeApi';
import { person, renderPage, signIn } from './render';

describe('organization logo', () => {
  it('is the uploaded one if there is one', () => {
    expect(organizationLogo('org-acme', 'https://example.com/logo.png')).toBe('https://example.com/logo.png');
  });

  it.each(['a', 'b', 'c', 'd', undefined])('is otherwise a default that exists (id %s)', (id) => {
    expect(existsSync(`public${organizationLogo(id, null)}`)).toBe(true);
  });
});

describe('empty project list', () => {
  it('says that there are no projects yet', async () => {
    fakeApi({ 'GET /projects': [] });
    signIn(person('OWNER'));
    renderPage(<ProjectsPage />);

    expect(await screen.findByText('No projects yet')).toBeInTheDocument();
  });

  it('does not say so when loading them failed', async () => {
    fakeApi({ 'GET /projects': fail(500, 'Down') });
    signIn(person('OWNER'));
    renderPage(<ProjectsPage />);

    expect(await screen.findByText('No results found.')).toBeInTheDocument();
    expect(screen.queryByText('No projects yet')).not.toBeInTheDocument();
  });
});

it('the page for wrong addresses is still announced as 404', () => {
  render(<NotFound />);
  expect(screen.getByText('404')).toBeInTheDocument();
});
