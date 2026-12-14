/**
 * cerrar-sesiones.int-spec.ts — AUTH-06, ADR-006 §7: DELETE /api/sesiones.
 *
 * User A has two real sessions; an unrelated user C has one; an anonymous
 * user D (no Apple, Google or password) has one. A signs out on every
 * device: both of A's sessions stop working, C's survives (RNF-SEC-006, the
 * `where` must carry `userId`), and D is refused with 409 CUENTA_ANONIMA
 * without losing its session (ADR-013).
 *
 * Requires a real DB. Run via
 * `ALLOW_DESTRUCTIVE_DB=1 pnpm api test:integration -- cerrar-sesiones`.
 */
import 'dotenv/config';
import request from 'supertest';
import type { Express } from 'express';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../src/infrastructure/http-express/app';
import { createTestContainer } from './support/test-container';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { Argon2PasswordHasher } from '../src/infrastructure/http/auth/argon2-password-hasher';
import { buildEncryptedEmailFields } from './support/encrypted-email.fixture';
import { crearSesionParaUsuario } from './support/session.fixture';

const ALLOW = process.env.ALLOW_DESTRUCTIVE_DB === '1';
const API_KEY = process.env.API_KEY ?? '';
const RUN_ID = `cerrar-sesiones-int-${Date.now()}`;

describe('DELETE /api/sesiones — sign out on every device (AUTH-06)', () => {
  let app: Express;
  let prisma: PrismaClient;
  const userIds: string[] = [];
  let authA1: string;
  let authA2: string;
  let authC: string;
  let authD: string;

  function me(auth: string) {
    return request(app)
      .get('/api/auth/me')
      .set('x-api-key', API_KEY)
      .set('Authorization', auth);
  }

  function cerrarSesiones(auth: string) {
    return request(app)
      .delete('/api/sesiones')
      .set('x-api-key', API_KEY)
      .set('Authorization', auth);
  }

  beforeAll(async () => {
    if (!ALLOW) return;

    const env = loadEnv();
    prisma = createPrismaClient(env);
    await prisma.$connect();
    app = createApp(createTestContainer(env, prisma), env);

    const passwordHash = await new Argon2PasswordHasher().hash(
      'password-valida-123',
    );
    const userA = await prisma.user.create({
      data: {
        nombre: `Cerrar Sesiones A ${RUN_ID}`,
        ...buildEncryptedEmailFields(`${RUN_ID}-a@example.com`, env),
        passwordHash,
      },
    });
    const userC = await prisma.user.create({
      data: {
        nombre: `Cerrar Sesiones C ${RUN_ID}`,
        ...buildEncryptedEmailFields(`${RUN_ID}-c@example.com`, env),
        passwordHash,
      },
    });
    // Anonymous: no appleSub, googleSub nor passwordHash (ADR-013).
    const userD = await prisma.user.create({
      data: { nombre: `Cerrar Sesiones D ${RUN_ID}` },
    });
    userIds.push(userA.id, userC.id, userD.id);

    authA1 = `Bearer ${(await crearSesionParaUsuario(prisma, userA.id)).token}`;
    authA2 = `Bearer ${(await crearSesionParaUsuario(prisma, userA.id)).token}`;
    authC = `Bearer ${(await crearSesionParaUsuario(prisma, userC.id)).token}`;
    authD = `Bearer ${(await crearSesionParaUsuario(prisma, userD.id)).token}`;
  });

  afterAll(async () => {
    if (!ALLOW) return;

    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('an anonymous account is refused with 409 CUENTA_ANONIMA and keeps its session', async () => {
    if (!ALLOW) return;

    const res = await cerrarSesiones(authD);

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CUENTA_ANONIMA');
    expect((await me(authD)).status).toBe(200);
  });

  it('a linked account: 204, every one of its sessions is revoked, another user keeps theirs', async () => {
    if (!ALLOW) return;

    expect((await me(authA1)).status).toBe(200);
    expect((await me(authA2)).status).toBe(200);

    const res = await cerrarSesiones(authA1);

    expect(res.status).toBe(204);
    expect((await me(authA1)).status).toBe(401);
    expect((await me(authA2)).status).toBe(401);
    expect(await prisma.session.count({ where: { userId: userIds[0] } })).toBe(
      0,
    );
    expect((await me(authC)).status).toBe(200);
  });

  it('repeating the call with the revoked session answers 401', async () => {
    if (!ALLOW) return;

    expect((await cerrarSesiones(authA1)).status).toBe(401);
  });
});
