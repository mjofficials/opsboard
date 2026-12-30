import { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SubscriptionsService } from '../billing/subscriptions.service.js';
import { OrganizationsService } from './organizations.service.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('uploading a logo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(['https://project.supabase.co', 'https://project.supabase.co/', 'https://project.supabase.co/rest/v1/'])(
    'sends the file to storage when SUPABASE_URL is %s',
    async (SUPABASE_URL) => {
      const fetch = vi.fn(async (..._args: unknown[]) => Response.json({ Id: '1', Key: 'organizations/avatars/logo.png' }));
      vi.stubGlobal('fetch', fetch);
      const organization = { findUnique: vi.fn(async () => ({ id: 'org' })), update: vi.fn() };
      const service = new OrganizationsService(
        { organization } as unknown as PrismaService,
        new ConfigService({ SUPABASE_URL, SUPABASE_KEY: 'key' }),
        {} as SubscriptionsService,
      );

      const file = { originalname: 'logo.png', mimetype: 'image/png', buffer: PNG } as Express.Multer.File;
      const { url } = await service.uploadAvatar('org', file);

      expect(String(fetch.mock.calls[0][0])).toMatch(/^https:\/\/project\.supabase\.co\/storage\/v1\/object\/organizations\/avatars\//);
      expect(url).toMatch(/^https:\/\/project\.supabase\.co\/storage\/v1\/object\/public\/organizations\/avatars\//);
      expect(organization.update).toHaveBeenCalledWith({ where: { id: 'org' }, data: { logoPath: url } });
    },
  );

  /** Uploads to a fake storage service, and returns the requests it received. */
  async function upload(buffer: Buffer, originalname: string, mimetype: string) {
    const fetch = vi.fn(async (..._args: unknown[]) => Response.json({ Id: '1', Key: 'k' }));
    vi.stubGlobal('fetch', fetch);
    const organization = { findUnique: vi.fn(async () => ({ id: 'org' })), update: vi.fn() };
    const service = new OrganizationsService(
      { organization } as unknown as PrismaService,
      new ConfigService({ SUPABASE_URL: 'https://project.supabase.co', SUPABASE_KEY: 'key' }),
      {} as SubscriptionsService,
    );
    const result = service.uploadAvatar('org', { originalname, mimetype, buffer } as Express.Multer.File);
    return { result, fetch };
  }

  it.each([
    ['png', 'image/png', PNG],
    ['jpg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0])],
    ['gif', 'image/gif', Buffer.from('GIF89a')],
    ['webp', 'image/webp', Buffer.from('RIFF\0\0\0\0WEBP')],
  ])('stores a %s under its real type, whatever the browser says', async (extension, type, buffer) => {
    const { result, fetch } = await upload(buffer, 'logo.html', 'text/html');
    expect((await result).url).toMatch(new RegExp(`\\.${extension}$`));
    const { headers } = fetch.mock.calls[0][1] as RequestInit;
    expect(new Headers(headers).get('content-type')).toBe(type);
  });

  it.each([
    ['a web page', '<html></html>'],
    ['an SVG, which can contain scripts', '<svg xmlns="http://www.w3.org/2000/svg"/>'],
  ])('refuses %s named .png', async (_, content) => {
    const { result, fetch } = await upload(Buffer.from(content), 'logo.png', 'image/png');
    await expect(result).rejects.toThrow('The logo must be a PNG, JPEG, GIF or WebP image');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('deleting an organization', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Storage answers in turn: the files it finds, then what it deleted. */
  function setup(logoPath: string | null, deletion = () => Response.json([{ name: 'deleted' }])) {
    const fetch = vi.fn(async (url: unknown, _init?: RequestInit) =>
      String(url).includes('/object/list/')
        ? Response.json([{ name: 'org-1.png' }, { name: 'org-2.webp' }, { name: 'other-org-3.png' }])
        : deletion());
    vi.stubGlobal('fetch', fetch);
    const organization = { findUnique: vi.fn(async () => ({ id: 'org', logoPath })), delete: vi.fn() };
    const service = new OrganizationsService(
      { organization } as unknown as PrismaService,
      new ConfigService({ SUPABASE_URL: 'https://project.supabase.co', SUPABASE_KEY: 'key' }),
      { stopBeforeDeletion: vi.fn() } as unknown as SubscriptionsService,
    );
    return { service, fetch, organization };
  }

  it('also deletes every logo it ever had, and no one else\'s', async () => {
    const { service, fetch, organization } = setup('https://project.supabase.co/logo.png');
    await service.remove('org');
    const [url, init] = fetch.mock.calls.at(-1)!;
    expect(String(url)).toBe('https://project.supabase.co/storage/v1/object/organizations');
    expect(init?.method).toBe('DELETE');
    expect(JSON.parse(String(init?.body))).toEqual({ prefixes: ['avatars/org-1.png', 'avatars/org-2.webp'] });
    expect(organization.delete).toHaveBeenCalledWith({ where: { id: 'org' } });
  });

  it('does not need storage when there was never a logo', async () => {
    const { service, fetch, organization } = setup(null);
    await service.remove('org');
    expect(fetch).not.toHaveBeenCalled();
    expect(organization.delete).toHaveBeenCalled();
  });

  it('can be tried again when the logos could not be deleted', async () => {
    const { service, organization } = setup('logo', () => Response.json({ message: 'down' }, { status: 500 }));
    await expect(service.remove('org')).rejects.toThrow('The logo could not be deleted. Please try again.');
    expect(organization.delete).not.toHaveBeenCalled();
  });
});
