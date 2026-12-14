import { aIngestaListItemDto } from '../../http/dto/ingesta-list.dto';
import {
  ingestasResponseSchema,
  ingestaDetalleResponseSchema,
} from './ingestas.schema';
import { aIngestaDetalleDto } from '../../http/dto/ingesta-detalle.dto';
import { Bucket } from '../../../domain/value-objects/bucket';

/**
 * `ingestasResponseSchema` — Phase 10 rollout of the openapi-contract-express
 * change (GET /api/ingestas). No query/path params — a plain list, so this
 * schema only needs the response side.
 */
describe('ingestasResponseSchema (sync guarantee)', () => {
  it('parses the real DTO output for an empty list', () => {
    const parsed = ingestasResponseSchema.parse({ ingestas: [] });
    expect(parsed.ingestas).toEqual([]);
  });

  it('parses the real DTO output for a PROCESADA item with a resolved banco', () => {
    const fecha = new Date('2026-07-15T00:00:00.000Z');
    const item = aIngestaListItemDto({
      id: 'ing-1',
      banco: 'BCI',
      nombreArchivo: 'movimientos.xlsx',
      estado: 'PROCESADA',
      motivoFallo: null,
      fecha,
      totalTransacciones: 10,
    });

    const parsed = ingestasResponseSchema.parse({ ingestas: [item] });
    expect(parsed.ingestas[0]).toEqual({
      id: 'ing-1',
      banco: 'BCI',
      nombreArchivo: 'movimientos.xlsx',
      estado: 'PROCESADA',
      motivoFallo: null,
      fecha: fecha.toISOString(),
      totalTransacciones: 10,
    });
  });

  it('parses the real DTO output for a FALLIDA item with banco=null and a motivoFallo', () => {
    const fecha = new Date('2026-07-15T00:00:00.000Z');
    const item = aIngestaListItemDto({
      id: 'ing-2',
      banco: null,
      nombreArchivo: 'cartola.pdf',
      estado: 'FALLIDA',
      motivoFallo: 'Banco no reconocido',
      fecha,
      totalTransacciones: 0,
    });

    const parsed = ingestasResponseSchema.parse({ ingestas: [item] });
    expect(parsed.ingestas[0]?.banco).toBeNull();
    expect(parsed.ingestas[0]?.estado).toBe('FALLIDA');
    expect(parsed.ingestas[0]?.motivoFallo).toBe('Banco no reconocido');
  });

  it('rejects an estado outside the PROCESADA|FALLIDA union', () => {
    const invalid = {
      ingestas: [
        {
          id: 'ing-1',
          banco: 'BCI',
          nombreArchivo: 'x.xlsx',
          estado: 'PENDIENTE', // not a valid wire value
          motivoFallo: null,
          fecha: '2026-07-15T00:00:00.000Z',
          totalTransacciones: 0,
        },
      ],
    };

    expect(() => ingestasResponseSchema.parse(invalid)).toThrow();
  });

  it('rejects totalTransacciones as a string (must be a JSON number, it is a row count not money)', () => {
    const invalid = {
      ingestas: [
        {
          id: 'ing-1',
          banco: 'BCI',
          nombreArchivo: 'x.xlsx',
          estado: 'PROCESADA',
          motivoFallo: null,
          fecha: '2026-07-15T00:00:00.000Z',
          totalTransacciones: '10',
        },
      ],
    };

    expect(() => ingestasResponseSchema.parse(invalid)).toThrow();
  });
});

describe('ingestaDetalleResponseSchema (sync guarantee, #143)', () => {
  const ingesta = {
    id: 'ing-1',
    banco: 'BCI',
    nombreArchivo: 'cartola.xlsx',
    estado: 'PROCESADA' as const,
    motivoFallo: null,
    fecha: new Date('2026-12-01T10:00:00.000Z'),
    totalTransacciones: 1,
  };

  it('parses the real DTO output of a PROCESADA import with movements', () => {
    const dto = aIngestaDetalleDto({
      ingesta,
      resumen: {
        desde: new Date('2026-11-03T00:00:00.000Z'),
        hasta: new Date('2026-11-03T00:00:00.000Z'),
        totalCargos: 15_990n,
        totalAbonos: 0n,
      },
      transacciones: [
        {
          id: 'tx-1',
          fecha: new Date('2026-11-03T00:00:00.000Z'),
          descripcion: 'Supermercado',
          cargo: 15_990n,
          abono: 0n,
          banco: 'BCI',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: '123',
          bucket: Bucket.Necesidades,
          categoria: null,
          ignorado: false,
          sobregiro: false,
          traspaso: false,
        },
      ],
    });

    expect(ingestaDetalleResponseSchema.parse(dto)).toEqual(dto);
  });

  it('parses the real DTO output of a FALLIDA import (null period, no movements)', () => {
    const dto = aIngestaDetalleDto({
      ingesta: { ...ingesta, estado: 'FALLIDA', banco: null, motivoFallo: 'x' },
      resumen: { desde: null, hasta: null, totalCargos: 0n, totalAbonos: 0n },
      transacciones: [],
    });

    expect(ingestaDetalleResponseSchema.parse(dto)).toEqual(dto);
  });

  it('rejects money as a JSON number', () => {
    const invalid = {
      ingesta: { ...ingesta, fecha: ingesta.fecha.toISOString() },
      resumen: { desde: null, hasta: null, totalCargos: 0, totalAbonos: 0 },
      transacciones: [],
    };
    expect(() => ingestaDetalleResponseSchema.parse(invalid)).toThrow();
  });
});
