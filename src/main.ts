import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApp } from './setup-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  setupApp(app);
  app.enableCors({ origin: ['http://localhost:3000', 'https://hazri.io'], credentials: true });

  await app.listen(process.env.PORT ?? 8080);
}
void bootstrap();
