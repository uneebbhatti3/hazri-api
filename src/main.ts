import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.schema';
import { AppModule } from './app.module';
import { setupApp } from './setup-app';
import { ARCJET, type Arcjet } from './arcjet/arcjet.module';
import { AUTH_RATE_LIMITED_PATHS, authRateLimit } from './arcjet/auth-rate-limit.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // Better Auth reads the raw body on /api/auth/*; AuthModule re-adds the parsers for other routes.
    bodyParser: false,
  });

  setupApp(app);
  // Same list better-auth trusts (trustedOrigins), so CORS and auth never disagree about an origin.
  const origins = app
    .get<ConfigService<Env, true>>(ConfigService)
    .get('CORS_ORIGINS', { infer: true });
  app.enableCors({ origin: origins, credentials: true });
  // After CORS so browsers can read a 429; before listen() so it runs ahead of the better-auth handler (registered at init).
  app.use(AUTH_RATE_LIMITED_PATHS, authRateLimit(app.get<Arcjet>(ARCJET)));

  await app.listen(process.env.PORT ?? 8080);
}
void bootstrap();
