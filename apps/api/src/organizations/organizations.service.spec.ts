import { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationsService } from './organizations.service.js';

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
      );

      const file = { originalname: 'logo.png', mimetype: 'image/png', buffer: Buffer.from('x') } as Express.Multer.File;
      const { url } = await service.uploadAvatar('org', file);

      expect(String(fetch.mock.calls[0][0])).toMatch(/^https:\/\/project\.supabase\.co\/storage\/v1\/object\/organizations\/avatars\//);
      expect(url).toMatch(/^https:\/\/project\.supabase\.co\/storage\/v1\/object\/public\/organizations\/avatars\//);
      expect(organization.update).toHaveBeenCalledWith({ where: { id: 'org' }, data: { logoPath: url } });
    },
  );
});
