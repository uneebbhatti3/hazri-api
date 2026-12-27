import { Injectable, Logger } from '@nestjs/common';
import { AfterCreate, DatabaseHook } from '@thallesp/nestjs-better-auth';
import type { User } from 'better-auth';
import { MailService } from '../../mail/mail.service';

/** Sends the welcome email after every new user, whether they signed up with a password or Google. */
@DatabaseHook()
@Injectable()
export class WelcomeEmailHook {
  private readonly logger = new Logger(WelcomeEmailHook.name);

  constructor(private readonly mail: MailService) {}

  @AfterCreate('user')
  async afterUserCreate(user: User): Promise<void> {
    // The account already exists, so a mail failure is logged, not thrown at the user.
    try {
      await this.mail.sendWelcome(user.email, user.name);
    } catch (error) {
      this.logger.error(`Welcome email failed for user ${user.id}`, error);
    }
  }
}
