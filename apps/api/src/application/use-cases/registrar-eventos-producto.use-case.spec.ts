import { RegistrarEventosProductoUseCase } from './registrar-eventos-producto.use-case';
import {
  NombreEventoProducto,
  RespuestaTeSirvio,
  type EventoProducto,
} from '../../domain/value-objects/evento-producto';

describe('RegistrarEventosProductoUseCase (ADR-011 §2)', () => {
  it('stores the whole batch for the user, with the app context', async () => {
    const repositorio = {
      registrar: vi.fn().mockResolvedValue(undefined),
      registrarDelServidor: vi.fn(),
    };
    const eventos: EventoProducto[] = [
      {
        nombre: NombreEventoProducto.RespuestaTeSirvio,
        ocurridoEn: new Date('2026-12-14T15:04:05.000Z'),
        propiedades: { respuesta: RespuestaTeSirvio.Si },
      },
    ];

    const result = await new RegistrarEventosProductoUseCase(
      repositorio,
    ).execute({
      userId: 'user-a',
      contexto: { plataforma: 'android', versionApp: '1.2.0' },
      eventos,
    });

    expect(result.isOk()).toBe(true);
    expect(repositorio.registrar).toHaveBeenCalledExactlyOnceWith(
      'user-a',
      { plataforma: 'android', versionApp: '1.2.0' },
      eventos,
    );
  });
});
