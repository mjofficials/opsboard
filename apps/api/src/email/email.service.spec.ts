import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service.js';

const send = vi.hoisted(() => vi.fn(async (_email: { html: string }) => ({ error: null })));
vi.mock('resend', () => ({ Resend: class { emails = { send }; } }));

it('sends the link with the logo from the web app', async () => {
  const service = new EmailService(new ConfigService({ RESEND_API_KEY: 'key', FRONTEND_URL: 'https://app.example.com' }));
  await service.sendLink('mia@example.com', 'Subject', 'Some text.', { label: 'Open', url: 'https://app.example.com/x?token=1' });

  const { html } = send.mock.calls[0][0];
  expect(html).toContain('src="https://app.example.com/email-logo.png"');
  expect(html).toContain('href="https://app.example.com/x?token=1"');
  expect(html).toContain('Some text.');
});
