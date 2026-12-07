import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';

/** App-wide setup shared by main.ts and the e2e tests, so tests run like production. */
export function setupApp(app: INestApplication): void {
  // Every route is served under /v1/* unless its controller sets another version
  // (GET /health is VERSION_NEUTRAL).
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // Validates and transforms every DTO with class-validator; strips unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
}
