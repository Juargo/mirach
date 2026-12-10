import { MarcarMovimientoIgnoradoUseCase } from './marcar-movimiento-ignorado.use-case';
import { IMarcarIgnoradoWriter } from '../ports/marcar-ignorado.port';
import { Result } from '../../shared/result';
import { TransaccionNoEncontradaError } from '../../domain/errors/transaccion-no-encontrada.error';

function makeWriter(
  result: Awaited<ReturnType<IMarcarIgnoradoWriter['marcar']>>,
): IMarcarIgnoradoWriter {
  return { marcar: vi.fn().mockResolvedValue(result) };
}

/** MOV-04: mark or unmark a movement as ignored. */
describe('MarcarMovimientoIgnoradoUseCase', () => {
  it('marks the caller’s movement as ignored through the writer', async () => {
    const writer = makeWriter(Result.ok({ id: 'tx-1', ignorado: true }));
    const useCase = new MarcarMovimientoIgnoradoUseCase(writer);

    const result = await useCase.execute({
      userId: 'user-a',
      transaccionId: 'tx-1',
      ignorado: true,
    });

    expect(result.isOk()).toBe(true);
    expect(result.getValue()).toEqual({ id: 'tx-1', ignorado: true });
    expect(writer.marcar).toHaveBeenCalledWith('user-a', 'tx-1', true);
  });

  it('unmarks it when ignorado is false', async () => {
    const writer = makeWriter(Result.ok({ id: 'tx-1', ignorado: false }));
    const useCase = new MarcarMovimientoIgnoradoUseCase(writer);

    const result = await useCase.execute({
      userId: 'user-a',
      transaccionId: 'tx-1',
      ignorado: false,
    });

    expect(result.getValue()).toEqual({ id: 'tx-1', ignorado: false });
    expect(writer.marcar).toHaveBeenCalledWith('user-a', 'tx-1', false);
  });

  it('returns TransaccionNoEncontradaError when the movement is not the caller’s', async () => {
    const writer = makeWriter(
      Result.fail(new TransaccionNoEncontradaError('tx-ajena')),
    );
    const useCase = new MarcarMovimientoIgnoradoUseCase(writer);

    const result = await useCase.execute({
      userId: 'user-a',
      transaccionId: 'tx-ajena',
      ignorado: true,
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(TransaccionNoEncontradaError);
  });
});
