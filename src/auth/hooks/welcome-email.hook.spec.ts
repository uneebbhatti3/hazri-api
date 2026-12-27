import type { User } from 'better-auth';
import type { MailService } from '../../mail/mail.service';
import { WelcomeEmailHook } from './welcome-email.hook';

describe('WelcomeEmailHook', () => {
  const user = { id: 'u1', name: 'Ali', email: 'ali@example.com' } as User;

  it('sends the welcome email to the new user', async () => {
    const sendWelcome = jest.fn().mockResolvedValue(undefined);
    await new WelcomeEmailHook({ sendWelcome } as unknown as MailService).afterUserCreate(user);
    expect(sendWelcome).toHaveBeenCalledWith('ali@example.com', 'Ali');
  });

  it('does not fail sign-up when the email cannot be sent', async () => {
    const sendWelcome = jest.fn().mockRejectedValue(new Error('down'));
    const hook = new WelcomeEmailHook({ sendWelcome } as unknown as MailService);
    await expect(hook.afterUserCreate(user)).resolves.toBeUndefined();
  });
});
