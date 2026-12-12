import { describe, it, expect, vi } from 'vitest';
import express, { type Express } from 'express';
import request from 'supertest';
import {
  registrarTraspasos,
  type CasosDeUsoTraspasos,
} from './traspasos.routes';
import { errorMiddleware } from '../middleware/error.middleware';
import { Result } from '../../../shared/result';
import { PeriodoInvalidoError } from '../../../domain/errors/periodo-invalido.error';
import { TransaccionNoEncontradaError } from '../../../domain/errors/transaccion-no-encontrada.error';
import { TraspasoInvalidoError } from '../../../domain/errors/traspaso-invalido.error';
import { TraspasoYaConfirmadoError } from '../../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../../domain/errors/traspaso-no-encontrado.error';

function makeDobles() {
  return {
    sugerir: { execute: vi.fn() },
    confirmar: { execute: vi.fn() },
    deshacer: { execute: vi.fn() },
    descartar: { execute: vi.fn() },
  };
}

function probeApp(d: ReturnType<typeof makeDobles>): Express {
  const app = express();
  app.use(express.json());
  const router = express.Router();
  router.use((req, _res, next) => {
    req.userId = 'user-x';
    next();
  });
  registrarTraspasos(router, d as unknown as CasosDeUsoTraspasos);
  app.use('/api', router);
  app.use(errorMiddleware);
  return app;
}

const PAR = { cargoId: 'c1', abonoId: 'a1' };

describe('GET /api/traspasos/sugeridos', () => {
  it('200 with each suggested pair, amounts as strings and ISO dates', async () => {
    const d = makeDobles();
    d.sugerir.execute.mockResolvedValue(
      Result.ok({
        periodo: '2026-07',
        sugerencias: [
          {
            cargo: {
              id: 'c1',
              fecha: new Date('2026-07-10T00:00:00.000Z'),
              descripcion: 'Traspaso a cuenta',
              monto: 100_000n,
              origen: 'BCI',
            },
            abono: {
              id: 'a1',
              fecha: new Date('2026-07-11T00:00:00.000Z'),
              descripcion: 'Traspaso de cuenta',
              monto: 100_000n,
              origen: 'Santander',
            },
          },
        ],
      }),
    );

    const res = await request(probeApp(d)).get(
      '/api/traspasos/sugeridos?periodo=2026-07',
    );

    expect(res.status).toBe(200);
    expect(d.sugerir.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      periodo: '2026-07',
    });
    expect(res.body).toEqual({
      periodo: '2026-07',
      sugerencias: [
        {
          cargo: {
            id: 'c1',
            fecha: '2026-07-10T00:00:00.000Z',
            descripcion: 'Traspaso a cuenta',
            monto: '100000',
            origen: 'BCI',
          },
          abono: {
            id: 'a1',
            fecha: '2026-07-11T00:00:00.000Z',
            descripcion: 'Traspaso de cuenta',
            monto: '100000',
            origen: 'Santander',
          },
        },
      ],
    });
  });

  it('400 on an invalid periodo, without echoing the input', async () => {
    const d = makeDobles();
    d.sugerir.execute.mockResolvedValue(
      Result.fail(new PeriodoInvalidoError('zzz')),
    );
    const res = await request(probeApp(d)).get(
      '/api/traspasos/sugeridos?periodo=zzz',
    );
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toContain('zzz');
  });
});

describe('POST /api/traspasos', () => {
  it('201 {id} when confirmed', async () => {
    const d = makeDobles();
    d.confirmar.execute.mockResolvedValue(Result.ok({ id: 'tr-1' }));
    const res = await request(probeApp(d)).post('/api/traspasos').send(PAR);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'tr-1' });
    expect(d.confirmar.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      ...PAR,
    });
  });

  it.each([
    {},
    { cargoId: 'c1' },
    { cargoId: 1, abonoId: 'a1' },
    { cargoId: '', abonoId: 'a' },
  ])(
    '400 BODY_INVALIDO for body %j, without calling the use case',
    async (body) => {
      const d = makeDobles();
      const res = await request(probeApp(d)).post('/api/traspasos').send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('BODY_INVALIDO');
      expect(d.confirmar.execute).not.toHaveBeenCalled();
    },
  );

  it('404 when either movement is not the user own', async () => {
    const d = makeDobles();
    d.confirmar.execute.mockResolvedValue(
      Result.fail(new TransaccionNoEncontradaError('c1')),
    );
    const res = await request(probeApp(d)).post('/api/traspasos').send(PAR);
    expect(res.status).toBe(404);
  });

  it('400 TRASPASO_INVALIDO when the criteria fail', async () => {
    const d = makeDobles();
    d.confirmar.execute.mockResolvedValue(
      Result.fail(new TraspasoInvalidoError()),
    );
    const res = await request(probeApp(d)).post('/api/traspasos').send(PAR);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('TRASPASO_INVALIDO');
  });

  it('409 TRASPASO_YA_CONFIRMADO when a movement is already in a transfer', async () => {
    const d = makeDobles();
    d.confirmar.execute.mockResolvedValue(
      Result.fail(new TraspasoYaConfirmadoError()),
    );
    const res = await request(probeApp(d)).post('/api/traspasos').send(PAR);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRASPASO_YA_CONFIRMADO');
  });
});

describe('DELETE /api/traspasos/:id', () => {
  it('204 when undone', async () => {
    const d = makeDobles();
    d.deshacer.execute.mockResolvedValue(Result.ok(undefined));
    const res = await request(probeApp(d)).delete('/api/traspasos/tr-1');
    expect(res.status).toBe(204);
    expect(d.deshacer.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      traspasoId: 'tr-1',
    });
  });

  it('404 when it is not the user own', async () => {
    const d = makeDobles();
    d.deshacer.execute.mockResolvedValue(
      Result.fail(new TraspasoNoEncontradoError()),
    );
    const res = await request(probeApp(d)).delete('/api/traspasos/tr-9');
    expect(res.status).toBe(404);
  });
});

describe('POST /api/traspasos/descartados', () => {
  it('204 when the pair is discarded', async () => {
    const d = makeDobles();
    d.descartar.execute.mockResolvedValue(Result.ok(undefined));
    const res = await request(probeApp(d))
      .post('/api/traspasos/descartados')
      .send(PAR);
    expect(res.status).toBe(204);
    expect(d.descartar.execute).toHaveBeenCalledWith({
      userId: 'user-x',
      ...PAR,
    });
  });

  it('400 BODY_INVALIDO on a malformed body', async () => {
    const d = makeDobles();
    const res = await request(probeApp(d))
      .post('/api/traspasos/descartados')
      .send({ cargoId: 'c1' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BODY_INVALIDO');
    expect(d.descartar.execute).not.toHaveBeenCalled();
  });

  it('404 when either movement is not the user own', async () => {
    const d = makeDobles();
    d.descartar.execute.mockResolvedValue(
      Result.fail(new TransaccionNoEncontradaError('c1')),
    );
    const res = await request(probeApp(d))
      .post('/api/traspasos/descartados')
      .send(PAR);
    expect(res.status).toBe(404);
  });
});
