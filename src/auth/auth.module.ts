import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';
import { betterAuth } from 'better-auth';
import type { Env } from '../config/env.schema';
import { MailModule } from '../mail/mail.module';
import { AuthRepository } from './auth.repository';
import { WelcomeEmailHook } from './hooks/welcome-email.hook';

@Module({
  providers: [AuthRepository],
  exports: [AuthRepository],
})
class AuthDatabaseModule {}

/**
 * Better Auth on /api/auth/*: email/password sign-up and sign-in, Google sign-in, sessions.
 * Registers a global guard: every route needs a session unless marked @AllowAnonymous().
 */
@Module({
  imports: [
    MailModule,
    BetterAuthModule.forRootAsync({
      imports: [AuthDatabaseModule],
      inject: [AuthRepository, ConfigService],
      useFactory: (repository: AuthRepository, config: ConfigService<Env, true>) => ({
        auth: betterAuth({
          secret: config.get('BETTER_AUTH_SECRET', { infer: true }),
          baseURL: config.get('BETTER_AUTH_URL', { infer: true }),
          trustedOrigins: config.get('CORS_ORIGINS', { infer: true }),
          database: repository.adapter(),
          advanced: { database: { generateId: 'uuid' } },
          emailAndPassword: { enabled: true },
          socialProviders: {
            google: {
              clientId: config.get('GOOGLE_CLIENT_ID', { infer: true }),
              clientSecret: config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
            },
          },
          // Empty object enables the @DatabaseHook() providers (WelcomeEmailHook).
          databaseHooks: {},
        }),
      }),
    }),
  ],
  providers: [WelcomeEmailHook],
})
export class AuthModule {}
