import { ObtenerLecturaMesUseCase } from './obtener-lectura-mes.use-case';
import { CalcularResumenMesUseCase } from './calcular-resumen-mes.use-case';
import { BucketSumRow } from '../ports/resumen-mes.port';
import { DatosLecturaMes, ILecturaMesReader } from '../ports/lectura-mes.port';
import { Bucket } from '../../domain/value-objects/bucket';
import { PeriodoInvalidoError } from '../../domain/errors/periodo-invalido.error';
import { PerfilPresupuesto } from '../../domain/value-objects/perfil-presupuesto';
import { NoOpLogger } from '../../../test/support/logger.double';

// Issue #326. No DB: the readers are test doubles.

function filas(deseos: bigint): BucketSumRow[] {
  const fila = (bucket: Bucket, totalCargo: bigint, totalAbono = 0n) => ({
    bucket,
    totalCargo,
    totalAbono,
    cantidadCargos: 1,
  });
  return [
    fila(Bucket.Ingreso, 0n, 1_000_000n),
    fila(Bucket.Necesidades, 500_000n),
    fila(Bucket.Deseos, deseos),
    fila(Bucket.Ahorro, 200_000n),
  ];
}

function crear(rows: BucketSumRow[], datos: DatosLecturaMes) {
  const reader: ILecturaMesReader = { leer: vi.fn().mockResolvedValue(datos) };
  const useCase = new ObtenerLecturaMesUseCase(
    new CalcularResumenMesUseCase(
      { sumarPorBucket: vi.fn().mockResolvedValue(rows) },
      { ultimoPeriodoConDatos: vi.fn().mockResolvedValue(null) },
      new NoOpLogger(),
      { obtener: () => Promise.resolve(PerfilPresupuesto.porDefecto()) },
    ),
    reader,
  );
  return { useCase, reader };
}

describe('ObtenerLecturaMesUseCase', () => {
  it('returns the reading of the resolved period with the facts of the reader', async () => {
    const fecha = new Date('2026-10-18T12:00:00.000Z');
    const { useCase, reader } = crear(filas(380_000n), {
      fechaUltimoMovimiento: fecha,
      cantidadDesconocido: 4,
      totalDesconocidoGustos: 50_000n,
    });

    const result = await useCase.execute({
      userId: 'user-a',
      periodo: '2026-10',
    });

    expect(result.isOk()).toBe(true);
    const valor = result.getValue();
    expect(valor.periodoMes.valor).toBe('2026-10');
    expect(valor.datosHasta).toBe(fecha);
    expect(valor.cantidadDesconocido).toBe(4);
    expect(valor.lectura.frase?.texto).toBe(
      'Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.',
    );
    expect(reader.leer).toHaveBeenCalledWith('user-a', valor.periodoMes);
  });

  it('fails with PeriodoInvalidoError and reads nothing for a malformed periodo', async () => {
    const { useCase, reader } = crear(filas(300_000n), {
      fechaUltimoMovimiento: null,
      cantidadDesconocido: 0,
      totalDesconocidoGustos: 0n,
    });

    const result = await useCase.execute({
      userId: 'user-a',
      periodo: 'octubre',
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(PeriodoInvalidoError);
    expect(reader.leer).not.toHaveBeenCalled();
  });
});
