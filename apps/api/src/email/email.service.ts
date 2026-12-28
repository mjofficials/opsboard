import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly configService: ConfigService) {}

  /** Address of a page in the web app. */
  webUrl(path: string) {
    return (this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000') + path;
  }

  /** Sends an email with one link. Failures are logged, never thrown. */
  async sendLink(to: string, subject: string, text: string, link: { label: string; url: string }) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    if (!apiKey) {
      // The link gives access to the account or organization, so keep it out of production logs
      const isProd = this.configService.get('NODE_ENV') === 'production';
      this.logger.warn(isProd ? 'RESEND_API_KEY is not set, so no email was sent' : `[Mock email] ${subject}: ${link.url}`);
      return;
    }
    try {
      const { error } = await new Resend(apiKey).emails.send({
        from: 'Opsboard <onboarding@opsboard.co.in>',
        to,
        subject,
        html: this.linkHtml(text, link),
      });
      if (error) this.logger.error(`Could not send "${subject}": ${error.message}`);
    } catch (error) {
      this.logger.error(`Could not send "${subject}": ${String(error)}`);
    }
  }

  /** The logo is a PNG served by the web app, because many mail apps don't show SVG. */
  private linkHtml(text: string, link: { label: string; url: string }) {
    return `<div style="max-width:480px;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">
<p style="font-size:20px;font-weight:bold"><img src="${this.webUrl('/email-logo.png')}" width="32" height="32" alt="" style="vertical-align:middle;margin-right:10px">Opsboard</p>
<p>${text}</p>
<p><a href="${link.url}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#6d3fe0;color:#ffffff;text-decoration:none">${link.label}</a></p>
</div>`;
  }
}
