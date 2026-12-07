import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { setupApp } from './../src/setup-app';

describe('POST /v1/contact (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('stores a demo request and returns its id', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/contact')
      .send({
        name: 'Test Person',
        schoolName: 'E2E School',
        role: 'OWNER',
        city: '',
        email: 'E2E@Example.com',
        studentCount: '300',
      })
      .expect(201);

    const body = res.body as { id: string };
    const row = await prisma.contact.findUniqueOrThrow({
      where: { id: body.id },
    });
    expect(row).toMatchObject({
      email: 'e2e@example.com',
      city: null,
      studentCount: 300,
    });
    await prisma.contact.delete({ where: { id: body.id } });
  });

  it('rejects invalid input with 400', () => {
    return request(app.getHttpServer())
      .post('/v1/contact')
      .send({ name: 'x', role: 'STUDENT' })
      .expect(400);
  });
});
