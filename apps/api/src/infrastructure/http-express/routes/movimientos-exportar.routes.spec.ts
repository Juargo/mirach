import express, { type Express } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { registrarExportarMovimientos } from './movimientos.routes';
import { errorMiddleware } from '../middleware/error.middleware';
import { Result } from '../../../shared/result';
import { Bucket } from '../../../domain/value-objects/bucket';
import type { ExportarMovimientosUseCase } from '../../../application/use-cases/exportar-movimientos.use-case';
import type { MovimientoMesRow } from '../../../application/ports/movimientos-mes.port';

type Doble = Pick<ExportarMovimientosUseCase, 'execute'>;

const FILA: MovimientoMesRow = {
  id: 'tx-1',
  fecha: new Date('2026-03-05T00:00:00.000Z'),
  descripcion: 'Supermercado Lider',
  cargo: 45990n,
  abono: 0n,
  banco: 'Banco de Chile',
  tipoCuenta: 'Cuenta Corriente',
  numeroCuenta: '00-123-45678-90',
  bucket: Bucket.Necesidades,
  categoria: { id: 'cat-1', nombre: 'Supermercado' },
  ignorado: false,
  sobregiro: false,
  traspaso: false,
};

function probeApp(
  uc: Doble,
  ahora = () => new Date('2026-12-10T15:00:00.000Z'),
): Express {
  const app = express();
  const router = express.Router();
  router.use((req, _res, next) => {
    req.userId = 'user-x';
    next();
  });
  registrarExportarMovimientos(router, uc as ExportarMovimientosUseCase, ahora);
  app.use('/api', router);
  app.use(errorMiddleware);
  return app;
}

describe('GET /api/movimientos/exportar (PRI-04)', () => {
  it('returns the CSV as a download for the authenticated user', async () => {
    const execute = vi.fn().mockResolvedValue(Result.ok([FILA]));

    const res = await request(probeApp({ execute }))
      .get('/api/movimientos/exportar')
      .buffer(true)
      .parse((r, cb) => {
        let data = '';
        r.setEncoding('utf8');
        r.on('data', (chunk: string) => (data += chunk));
        r.on('end', () => cb(null, data));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="mirach-movimientos-2026-12-10.csv"',
    );
    expect(res.body).toBe(
      '﻿Fecha;Descripción;Monto;Bloque;Categoría;Origen;Ignorado;Sobregiro;Traspaso\r\n' +
        '2026-03-05;Supermercado Lider;-45990;Necesidades;Supermercado;Banco de Chile;No;No;No\r\n',
    );
    expect(execute).toHaveBeenCalledWith({ userId: 'user-x' });
  });

  it('ignores any query parameter: there is no period and no plan window', async () => {
    const execute = vi.fn().mockResolvedValue(Result.ok([]));

    const res = await request(probeApp({ execute })).get(
      '/api/movimientos/exportar?periodo=2020-01&userId=otro',
    );

    expect(res.status).toBe(200);
    expect(execute).toHaveBeenCalledWith({ userId: 'user-x' });
  });

  it('sends an unexpected failure to the error middleware as a 500', async () => {
    const execute = vi.fn().mockRejectedValue(new Error('db down'));

    const res = await request(probeApp({ execute })).get(
      '/api/movimientos/exportar',
    );

    expect(res.status).toBe(500);
    expect(res.headers['content-disposition']).toBeUndefined();
  });
});
