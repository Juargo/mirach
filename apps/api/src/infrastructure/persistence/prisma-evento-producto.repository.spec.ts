import type { PrismaClient } from '@prisma/client';
import { PrismaEventoProductoRepository } from './prisma-evento-producto.repository';
import {
  NombreEventoProducto,
  RespuestaTeSirvio,
} from '../../domain/value-objects/evento-producto';

describe('PrismaEventoProductoRepository.registrar', () => {
  it('inserts the batch in one createMany, every row with the userId and the app context', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 2 });
    const prisma = {
      eventoProducto: { createMany },
    } as unknown as PrismaClient;
    const ocurridoEn = new Date('2026-12-14T15:04:05.000Z');

    await new PrismaEventoProductoRepository(prisma).registrar(
      'user-a',
      { plataforma: 'ios' },
      [
        {
          nombre: NombreEventoProducto.RespuestaTeSirvio,
          ocurridoEn,
          propiedades: { respuesta: RespuestaTeSirvio.Si },
        },
        {
          nombre: NombreEventoProducto.RespuestaTeSirvio,
          ocurridoEn,
          propiedades: { respuesta: RespuestaTeSirvio.No },
        },
      ],
    );

    expect(createMany).toHaveBeenCalledExactlyOnceWith({
      data: [
        {
          userId: 'user-a',
          nombre: 'respuesta_te_sirvio',
          ocurridoEn,
          plataforma: 'ios',
          versionApp: null,
          propiedades: { respuesta: 'si' },
        },
        {
          userId: 'user-a',
          nombre: 'respuesta_te_sirvio',
          ocurridoEn,
          plataforma: 'ios',
          versionApp: null,
          propiedades: { respuesta: 'no' },
        },
      ],
    });
  });
});
