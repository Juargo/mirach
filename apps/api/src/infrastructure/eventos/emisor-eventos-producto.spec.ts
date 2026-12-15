import type { IEventoProductoRepository } from '../../application/ports/evento-producto-repository.port';
import type { ILogger } from '../../application/ports/logger.port';
import type { ITareasEnSegundoPlano } from '../../application/ports/tareas-en-segundo-plano.port';
import { NombreEventoProducto } from '../../domain/value-objects/evento-producto';
import { EmisorEventosProducto } from './emisor-eventos-producto';

const ahora = new Date('2026-12-15T12:00:00.000Z');

function armar(registrar = vi.fn().mockResolvedValue(undefined)) {
  const tareas: Array<() => Promise<void>> = [];
  const programador: ITareasEnSegundoPlano = {
    programar: (tarea) => {
      tareas.push(tarea);
    },
  };
  const repositorio = {
    registrar: vi.fn(),
    registrarDelServidor: registrar,
  } as unknown as IEventoProductoRepository;
  const logger = {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } satisfies ILogger;
  const emisor = new EmisorEventosProducto(
    repositorio,
    programador,
    { ahora: () => ahora },
    logger,
  );
  const correrTareas = () => Promise.all(tareas.map((t) => t()));
  return { emisor, registrar, logger, tareas, correrTareas };
}

describe('EmisorEventosProducto (ADR-011 §2, #389)', () => {
  it('stores the event in the background, stamped with the clock, without blocking the caller', async () => {
    const { emisor, registrar, tareas, correrTareas } = armar();

    emisor.emitir({
      userId: null,
      evento: { nombre: NombreEventoProducto.CuentaEliminada, propiedades: {} },
    });

    expect(registrar).not.toHaveBeenCalled();
    expect(tareas).toHaveLength(1);
    await correrTareas();
    expect(registrar).toHaveBeenCalledExactlyOnceWith(
      null,
      { nombre: 'cuenta_eliminada', propiedades: {} },
      ahora,
    );
  });

  it('logs a warn with the event name and never rethrows when the insert fails', async () => {
    const registrar = vi.fn().mockRejectedValue(new TypeError('db down'));
    const { emisor, logger, correrTareas } = armar(registrar);

    emisor.emitir({
      userId: null,
      evento: { nombre: NombreEventoProducto.CuentaEliminada, propiedades: {} },
    });

    await expect(correrTareas()).resolves.toBeDefined();
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
      'evento de producto no registrado',
      { nombre: 'cuenta_eliminada', errorName: 'TypeError' },
    );
  });

  it('drops an event that fails its Zod schema, with a warn, and never stores it', async () => {
    const { emisor, registrar, logger, correrTareas } = armar();

    emisor.emitir({
      userId: null,
      evento: {
        nombre: NombreEventoProducto.CuentaEliminada,
        propiedades: { email: 'a@b.cl' },
      } as never,
    });
    await correrTareas();

    expect(registrar).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
      'evento de producto inválido',
      { nombre: 'cuenta_eliminada' },
    );
  });
});
