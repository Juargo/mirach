import { describe, it, expect, vi } from 'vitest';
import { Result } from '../../shared/result';
import { ConfirmarTraspasoUseCase } from './confirmar-traspaso.use-case';
import { DeshacerTraspasoUseCase } from './deshacer-traspaso.use-case';
import { DescartarTraspasoUseCase } from './descartar-traspaso.use-case';
import type { ITraspasoWriter } from '../ports/traspaso.port';
import type { FilaTraspaso } from '../../domain/value-objects/traspaso';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';
import { TraspasoInvalidoError } from '../../domain/errors/traspaso-invalido.error';
import { TraspasoYaConfirmadoError } from '../../domain/errors/traspaso-ya-confirmado.error';
import { TraspasoNoEncontradoError } from '../../domain/errors/traspaso-no-encontrado.error';

const fila = (over: Partial<FilaTraspaso> & { id: string }): FilaTraspaso => ({
  cuentaId: 'cta-1',
  fecha: new Date('2026-07-10T00:00:00.000Z'),
  cargo: 100_000n,
  abono: 0n,
  ignorado: false,
  sobregiro: false,
  enTraspaso: false,
  ...over,
});
const c = fila({ id: 'c' });
const a = fila({ id: 'a', cuentaId: 'cta-2', cargo: 0n, abono: 100_000n });

function makeWriter(filas: FilaTraspaso[]) {
  const writer = {
    buscarFilas: vi.fn().mockResolvedValue(filas),
    crear: vi.fn().mockResolvedValue(Result.ok({ id: 'tr-1' })),
    deshacer: vi.fn().mockResolvedValue(Result.ok(undefined)),
    descartar: vi.fn().mockResolvedValue(undefined),
  };
  return writer satisfies ITraspasoWriter;
}

describe('ConfirmarTraspasoUseCase (rule 4)', () => {
  it('creates the transfer for a valid pair, looking rows up by user', async () => {
    const w = makeWriter([c, a]);
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getValue()).toEqual({ id: 'tr-1' });
    expect(w.buscarFilas).toHaveBeenCalledWith('u', ['c', 'a']);
    expect(w.crear).toHaveBeenCalledWith('c', 'a');
  });

  it('404 when either row is not the user own (anti-enumeration)', async () => {
    const w = makeWriter([c]);
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
    expect(w.crear).not.toHaveBeenCalled();
  });

  it('400 when the criteria fail (same account)', async () => {
    const w = makeWriter([c, { ...a, cuentaId: 'cta-1' }]);
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getError()).toBeInstanceOf(TraspasoInvalidoError);
    expect(w.crear).not.toHaveBeenCalled();
  });

  it('400 when the ids are swapped (credit given as the charge)', async () => {
    const w = makeWriter([c, a]);
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'a',
      abonoId: 'c',
    });
    expect(r.getError()).toBeInstanceOf(TraspasoInvalidoError);
  });

  it('409 when a row is already in a transfer', async () => {
    const w = makeWriter([{ ...c, enTraspaso: true }, a]);
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getError()).toBeInstanceOf(TraspasoYaConfirmadoError);
    expect(w.crear).not.toHaveBeenCalled();
  });

  it('409 when the database says the row got linked meanwhile', async () => {
    const w = makeWriter([c, a]);
    w.crear.mockResolvedValue(Result.fail(new TraspasoYaConfirmadoError()));
    const r = await new ConfirmarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getError()).toBeInstanceOf(TraspasoYaConfirmadoError);
  });
});

describe('DeshacerTraspasoUseCase (rule 4)', () => {
  it('undoes the transfer of the user', async () => {
    const w = makeWriter([]);
    const r = await new DeshacerTraspasoUseCase(w).execute({
      userId: 'u',
      traspasoId: 'tr-1',
    });
    expect(r.isOk()).toBe(true);
    expect(w.deshacer).toHaveBeenCalledWith('u', 'tr-1');
  });

  it('propagates the 404 when it is not the user own', async () => {
    const w = makeWriter([]);
    w.deshacer.mockResolvedValue(Result.fail(new TraspasoNoEncontradoError()));
    const r = await new DeshacerTraspasoUseCase(w).execute({
      userId: 'u',
      traspasoId: 'x',
    });
    expect(r.getError()).toBeInstanceOf(TraspasoNoEncontradoError);
  });
});

describe('DescartarTraspasoUseCase (rule 4)', () => {
  it('remembers the pair, and a second call is not an error (idempotent)', async () => {
    const w = makeWriter([c, a]);
    const uc = new DescartarTraspasoUseCase(w);
    const input = { userId: 'u', cargoId: 'c', abonoId: 'a' };
    expect((await uc.execute(input)).isOk()).toBe(true);
    expect((await uc.execute(input)).isOk()).toBe(true);
    expect(w.descartar).toHaveBeenCalledTimes(2);
    expect(w.descartar).toHaveBeenCalledWith('c', 'a');
  });

  it('404 when either row is not the user own, and nothing is stored', async () => {
    const w = makeWriter([a]);
    const r = await new DescartarTraspasoUseCase(w).execute({
      userId: 'u',
      cargoId: 'c',
      abonoId: 'a',
    });
    expect(r.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
    expect(w.descartar).not.toHaveBeenCalled();
  });
});
