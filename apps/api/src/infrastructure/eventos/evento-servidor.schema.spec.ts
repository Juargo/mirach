import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  NOMBRES_EVENTO_PRODUCTO,
  NombreEventoProducto,
} from '../../domain/value-objects/evento-producto';
import { eventoServidorSchema } from './evento-servidor.schema';

const MIGRACIONES = join(__dirname, '../../../prisma/migrations');

/** The names of the last migration that (re)defines the CHECK on `nombre`. */
function nombresDelCheck(): string[] {
  const definiciones = readdirSync(MIGRACIONES)
    .sort()
    .map((dir) => {
      try {
        return readFileSync(join(MIGRACIONES, dir, 'migration.sql'), 'utf8');
      } catch {
        return '';
      }
    })
    .flatMap((sql) => [
      ...sql.matchAll(
        /"EventoProducto_nombre_check" CHECK \("nombre" IN \(([^)]*)\)\)/g,
      ),
    ]);
  const ultima = definiciones.at(-1);
  if (!ultima) throw new Error('no EventoProducto_nombre_check found');
  return [...ultima[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
}

describe('server product events (ADR-011 §2, #389)', () => {
  it('the CHECK of the last migration lists exactly the domain names', () => {
    expect(nombresDelCheck()).toEqual([...NOMBRES_EVENTO_PRODUCTO].sort());
  });

  it('the closed list holds every event of ADR-011 §2', () => {
    expect([...NOMBRES_EVENTO_PRODUCTO].sort()).toEqual(
      [
        'cuenta_creada',
        'consentimiento_aceptado',
        'ingesta_preview',
        'ingesta_confirmada',
        'ingesta_fallida',
        'perfil_cambiado',
        'plan_cambiado',
        'cuenta_eliminada',
        'resumen_visto',
        'onboarding_paso',
        'guia_banco_abierta',
        'respuesta_te_sirvio',
      ].sort(),
    );
  });

  it('accepts cuenta_eliminada with no properties', () => {
    expect(
      eventoServidorSchema.safeParse({
        nombre: NombreEventoProducto.CuentaEliminada,
        propiedades: {},
      }).success,
    ).toBe(true);
  });

  it.each([
    ['free text in propiedades', { propiedades: { motivo: 'me aburrí' } }],
    ['an app event name', { nombre: 'respuesta_te_sirvio' }],
    ['an unknown key', { userId: 'u1' }],
  ])('rejects %s', (_caso, over) => {
    expect(
      eventoServidorSchema.safeParse({
        nombre: NombreEventoProducto.CuentaEliminada,
        propiedades: {},
        ...over,
      }).success,
    ).toBe(false);
  });

  it.each([
    ['cuenta_creada', { metodo: 'apple' }],
    ['consentimiento_aceptado', { tipo: 'cartolas' }],
    ['perfil_cambiado', { perfil: '80_10_10', cambios: ['perfil', 'ingreso'] }],
    ['perfil_cambiado', { perfil: 'personalizado', cambios: ['dia_corte'] }],
  ])('accepts %s with %o', (nombre, propiedades) => {
    expect(
      eventoServidorSchema.safeParse({ nombre, propiedades }).success,
    ).toBe(true);
  });

  it.each([
    ['cuenta_creada', { metodo: 'password' }],
    ['cuenta_creada', {}],
    ['consentimiento_aceptado', { tipo: 'terminos', version: '1.0' }],
    ['perfil_cambiado', { perfil: '50_30_20', cambios: [] }],
    ['perfil_cambiado', { perfil: '60_20_20', cambios: ['perfil'] }],
    [
      'perfil_cambiado',
      { perfil: 'personalizado', cambios: ['perfil'], ingreso: '1500000' },
    ],
  ])('rejects %s with %o', (nombre, propiedades) => {
    expect(
      eventoServidorSchema.safeParse({ nombre, propiedades }).success,
    ).toBe(false);
  });

  it.each([
    ['ingesta_preview', { banco: 'Itaú', formato: 'pdf' }],
    [
      'ingesta_confirmada',
      {
        banco: 'Banco de Chile',
        formato: 'xlsx',
        movimientos: 40,
        desconocidos: 0,
      },
    ],
    [
      'ingesta_fallida',
      {
        etapa: 'commit',
        codigo: 'sin_movimientos',
        banco: 'BCI',
        formato: 'xlsx',
      },
    ],
    ['ingesta_fallida', { etapa: 'preview', codigo: 'banco_no_reconocido' }],
  ])('accepts %s with %o', (nombre, propiedades) => {
    expect(
      eventoServidorSchema.safeParse({ nombre, propiedades }).success,
    ).toBe(true);
  });

  it.each([
    ['ingesta_preview', { banco: 'Banco Falso', formato: 'pdf' }],
    ['ingesta_preview', { banco: 'BCI', formato: 'csv' }],
    ['ingesta_confirmada', { banco: 'BCI' }],
    ['ingesta_confirmada', { banco: 'BCI', formato: 'pdf' }],
    [
      'ingesta_confirmada',
      { banco: 'BCI', formato: 'pdf', movimientos: -1, desconocidos: 0 },
    ],
    [
      'ingesta_confirmada',
      { banco: 'BCI', formato: 'pdf', movimientos: 3, desconocidos: 1.5 },
    ],
    [
      'ingesta_confirmada',
      { banco: 'BCI', formato: 'pdf', movimientos: 3, desconocidos: 4 },
    ],
    [
      'ingesta_confirmada',
      {
        banco: 'BCI',
        formato: 'pdf',
        movimientos: 3_000_000_000,
        desconocidos: 0,
      },
    ],
    [
      'ingesta_confirmada',
      { banco: 'BCI', formato: 'pdf', movimientos: null, desconocidos: 0 },
    ],
    [
      'ingesta_confirmada',
      {
        banco: 'BCI',
        formato: 'pdf',
        movimientos: 3,
        desconocidos: 1,
        monto: '15000',
      },
    ],
    ['ingesta_fallida', { etapa: 'preview', codigo: 'otro' }],
    [
      'ingesta_fallida',
      { etapa: 'commit', codigo: 'error_interno', archivo: 'cartola.pdf' },
    ],
  ])('rejects %s with %o', (nombre, propiedades) => {
    expect(
      eventoServidorSchema.safeParse({ nombre, propiedades }).success,
    ).toBe(false);
  });
});
