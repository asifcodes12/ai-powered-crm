import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { PrismaService } from './prisma/prisma.service';

/**
 * Integration-style HTTP tests: real Nest app (guards, pipes, filters, JWT)
 * with Prisma replaced by an in-memory fake. No database required.
 */
describe('CRM API (integration, mocked Prisma)', () => {
  let app: INestApplication;
  let repToken: string;

  const repUser = {
    id: 'rep-1',
    name: 'Demo Rep',
    email: 'rep@crm.local',
    passwordHash: bcrypt.hashSync('Rep123!', 4),
    role: Role.SALES_REPRESENTATIVE,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const fakePrisma: Record<string, unknown> & {
    lead: { findMany: jest.Mock; count: jest.Mock };
  } = {
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === repUser.email || where.id === repUser.id) return repUser;
        return null;
      }),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    lead: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'lead-1', name: 'Alex Example', email: 'alex@acme.example', assignedToId: 'rep-1' },
      ]),
      count: jest.fn().mockResolvedValue(1),
    },
    $transaction: jest.fn(async (arg: unknown) =>
      Array.isArray(arg) ? Promise.all(arg) : (arg as (tx: unknown) => unknown)(fakePrisma),
    ),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'integration-test-secret';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/auth/login returns { accessToken, user }', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'rep@crm.local', password: 'Rep123!' })
      .expect(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: 'rep@crm.local', role: 'SALES_REPRESENTATIVE' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    repToken = res.body.accessToken;
  });

  it('rejects bad credentials and invalid payloads with the consistent error shape', async () => {
    const bad = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'rep@crm.local', password: 'wrong' })
      .expect(401);
    expect(bad.body).toMatchObject({ statusCode: 401, message: 'Invalid email or password' });
    expect(bad.body).toHaveProperty('timestamp');
    expect(bad.body).toHaveProperty('path');

    const invalid = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' })
      .expect(400);
    expect(invalid.body.statusCode).toBe(400);
    expect(Array.isArray(invalid.body.message)).toBe(true);
  });

  it('requires a Bearer token for protected routes', async () => {
    await request(app.getHttpServer()).get('/api/leads').expect(401);
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('GET /api/auth/me and /api/leads work with the token; list shape is { data, total, page, pageSize }', async () => {
    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${repToken}`)
      .expect(200);
    expect(me.body.email).toBe('rep@crm.local');

    const leads = await request(app.getHttpServer())
      .get('/api/leads?page=1&pageSize=10')
      .set('Authorization', `Bearer ${repToken}`)
      .expect(200);
    expect(leads.body).toMatchObject({ total: 1, page: 1, pageSize: 10 });
    expect(leads.body.data).toHaveLength(1);
    // Ownership scope reached the database query.
    expect(fakePrisma.lead.findMany.mock.calls[0][0].where.assignedToId).toBe('rep-1');
  });

  it('forbids reps from admin-only user management', async () => {
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${repToken}`)
      .expect(403);
  });

  it('POST /api/auth/logout confirms logout', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${repToken}`)
      .expect(200);
    expect(res.body).toEqual({ message: 'Logged out successfully' });
  });
});
