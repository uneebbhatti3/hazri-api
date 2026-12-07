import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/setup-app';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
  });

  it('serves routes under /v1', () => {
    return request(app.getHttpServer()).get('/v1').expect(200).expect('Hello World!');
  });

  it('does not serve unversioned routes', () => {
    return request(app.getHttpServer()).get('/').expect(404);
  });

  it('keeps GET /health unversioned for the Docker healthcheck and deploy', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => expect(res.body).toMatchObject({ status: 'ok' }));
  });

  afterEach(async () => {
    await app.close();
  });
});
