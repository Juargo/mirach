import 'dotenv/config';
import { createPrismaClient } from '../src/infrastructure/persistence/create-prisma-client';
import { loadEnv } from '../src/config/env';
import { PrismaEventoProductoRepository } from '../src/infrastructure/persistence/prisma-evento-producto.repository';
import {
  NombreEventoProducto,
  RespuestaTeSirvio,
} from '../src/domain/value-objects/evento-producto';

describe('PrismaEventoProductoRepository (integración, ADR-011 §2)', () => {
  const env = loadEnv();
  const prisma = createPrismaClient(env);
  const repo = new PrismaEventoProductoRepository(prisma);
  const nombres = ['eventos-a@test.local', 'eventos-b@test.local'];
  const ocurridoEn = new Date('2026-12-14T15:04:05.000Z');
  let userA: string;
  let userB: string;

  const limpiar = async () => {
    const usuarios = await prisma.user.findMany({
      where: { nombre: { in: nombres } },
      select: { id: true },
    });
    const ids = usuarios.map((u) => u.id);
    await prisma.eventoProducto.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  beforeEach(async () => {
    await limpiar();
    userA = (await prisma.user.create({ data: { nombre: nombres[0] } })).id;
    userB = (await prisma.user.create({ data: { nombre: nombres[1] } })).id;
  });

  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
  });

  it('stores the batch for the user only, with the app context', async () => {
    await repo.registrar(
      userA,
      { plataforma: 'android', versionApp: '1.2.0' },
      [
        {
          nombre: NombreEventoProducto.RespuestaTeSirvio,
          ocurridoEn,
          propiedades: { respuesta: RespuestaTeSirvio.No },
        },
      ],
    );

    const filas = await prisma.eventoProducto.findMany({
      where: { userId: userA },
      select: {
        nombre: true,
        ocurridoEn: true,
        plataforma: true,
        versionApp: true,
        propiedades: true,
      },
    });
    expect(filas).toEqual([
      {
        nombre: 'respuesta_te_sirvio',
        ocurridoEn,
        plataforma: 'android',
        versionApp: '1.2.0',
        propiedades: { respuesta: 'no' },
      },
    ]);
    expect(
      await prisma.eventoProducto.count({ where: { userId: userB } }),
    ).toBe(0);
  });

  it('without app headers the platform and version stay null', async () => {
    await repo.registrar(userA, {}, [
      {
        nombre: NombreEventoProducto.RespuestaTeSirvio,
        ocurridoEn,
        propiedades: { respuesta: RespuestaTeSirvio.Si },
      },
    ]);

    const fila = await prisma.eventoProducto.findFirstOrThrow({
      where: { userId: userA },
    });
    expect(fila.plataforma).toBeNull();
    expect(fila.versionApp).toBeNull();
  });

  it.each([
    ['a name outside the closed list', { nombre: 'evento_inventado' }],
    ['a user event without a user', { userId: null }],
    ['a platform outside the closed list', { plataforma: 'web' }],
  ])('the database rejects %s (CHECK)', async (_caso, over) => {
    await expect(
      prisma.eventoProducto.create({
        data: {
          userId: userA,
          nombre: 'respuesta_te_sirvio',
          ocurridoEn,
          propiedades: { respuesta: 'si' },
          ...over,
        },
      }),
    ).rejects.toThrow();
  });

  it('stores cuenta_eliminada without a user (#389)', async () => {
    const antes = await prisma.eventoProducto.count({
      where: { userId: null, nombre: 'cuenta_eliminada' },
    });

    await repo.registrarDelServidor(
      null,
      { nombre: NombreEventoProducto.CuentaEliminada, propiedades: {} },
      ocurridoEn,
    );

    const fila = await prisma.eventoProducto.findFirstOrThrow({
      where: { userId: null, nombre: 'cuenta_eliminada', ocurridoEn },
      orderBy: { id: 'desc' },
    });
    expect(fila.plataforma).toBeNull();
    expect(fila.propiedades).toEqual({});
    expect(
      await prisma.eventoProducto.count({
        where: { userId: null, nombre: 'cuenta_eliminada' },
      }),
    ).toBe(antes + 1);
    await prisma.eventoProducto.delete({ where: { id: fila.id } });
  });

  it('deletes only the events that happened before the cutoff (13-month retention)', async () => {
    const corte = new Date('2025-11-15T10:30:00.000Z');
    const evento = (userId: string, cuando: Date) => ({
      userId,
      nombre: NombreEventoProducto.ResumenVisto,
      ocurridoEn: cuando,
      propiedades: { conDatos: true },
    });
    await prisma.eventoProducto.createMany({
      data: [
        evento(userA, new Date('2025-11-15T10:29:59.999Z')),
        evento(userB, new Date('2024-01-01T00:00:00.000Z')),
        evento(userA, corte),
        evento(userB, ocurridoEn),
      ],
    });

    const borrados = await repo.borrarAnterioresA(corte);

    expect(borrados).toBe(2);
    const quedan = await prisma.eventoProducto.findMany({
      where: { userId: { in: [userA, userB] } },
      select: { userId: true, ocurridoEn: true },
      orderBy: { ocurridoEn: 'asc' },
    });
    expect(quedan).toEqual([
      { userId: userA, ocurridoEn: corte },
      { userId: userB, ocurridoEn },
    ]);
  });
});
