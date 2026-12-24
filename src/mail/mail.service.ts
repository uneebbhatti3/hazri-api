import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import type { Env } from '../config/env.schema';

/** Resend template "Welcome School". Its from, subject and variable fallbacks are set in Resend. */
export const WELCOME_TEMPLATE_ID = '370399aa-bd31-4f84-88f3-b0f75a113614';

@Injectable()
export class MailService {
  private readonly resend: Resend;

  constructor(config: ConfigService<Env, true>) {
    this.resend = new Resend(config.get('RESEND_API_KEY', { infer: true }));
  }

  async sendWelcome(to: string, userName: string): Promise<void> {
    const { error } = await this.resend.emails.send({
      to,
      template: { id: WELCOME_TEMPLATE_ID, variables: { USER_NAME: userName } },
    });
    if (error) throw new Error(`Resend: ${error.message}`);
  }
}
