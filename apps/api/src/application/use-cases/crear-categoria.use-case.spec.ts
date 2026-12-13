import { CrearCategoriaUseCase } from './crear-categoria.use-case';
import { ICategoriaRepository } from '../ports/categoria-repository.port';
import { IPatronRepository } from '../ports/patron-repository.port';
import { NombreCategoriaInvalidoError } from '../../domain/errors/nombre-categoria-invalido.error';
import { BucketNoAsignableError } from '../../domain/errors/bucket-no-asignable.error';
import { NombreCategoriaDuplicadoError } from '../../domain/errors/nombre-categoria-duplicado.error';
import { PatronEnLoteInvalidoError } from '../../domain/errors/patron-en-lote-invalido.error';
import { MatchTypeInvalidoError } from '../../domain/errors/match-type-invalido.error';
import { PatronDuplicadoError } from '../../domain/errors/patron-duplicado.error';
import { IconoCategoriaInvalidoError } from '../../domain/errors/icono-categoria-invalido.error';
import { Bucket } from '../../domain/value-objects/bucket';
import { Result } from '../../shared/result';

/** CLA-17: the pattern that already holds the text, with its category. */
const EXISTENTE = {
  patronId: 'patron-existente',
  categoriaId: 'cat-otra',
  categoria: 'Otra',
  bucket: 'Deseos' as never,
};

function makeRepo(
  overrides: Partial<ICategoriaRepository> = {},
): ICategoriaRepository {
  return {
    listarConPatrones: vi.fn(),
    buscarPorId: vi.fn(),
    existeNombre: vi.fn().mockResolvedValue(false),
    crearConPatrones: vi.fn().mockResolvedValue(
      Result.ok({
        id: 'cat-nueva',
        nombre: 'Mascotas',
        bucket: Bucket.Deseos,
        patrones: [],
        transaccionesCount: 0,
        icono: null,
      }),
    ),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
    ...overrides,
  };
}

function makePatronRepo(
  overrides: Partial<IPatronRepository> = {},
): IPatronRepository {
  return {
    buscarPorId: vi.fn(),
    buscarPorTexto: vi.fn().mockResolvedValue(null),
    crear: vi.fn(),
    actualizar: vi.fn(),
    eliminar: vi.fn(),
    ...overrides,
  };
}

describe('CrearCategoriaUseCase', () => {
  it('crea la categoría con nombre + bucket válidos (CA-01), patrones ausente ⇒ [] byte-identical', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: '  Mascotas  ',
      bucket: 'Deseos',
    });

    expect(result.isOk()).toBe(true);
    expect(repo.crearConPatrones).toHaveBeenCalledWith('user-1', {
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: null,
      patrones: [],
    });
  });

  it('patrones: [] explícito se comporta idéntico a la ausencia', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [],
    });

    expect(result.isOk()).toBe(true);
    expect(repo.crearConPatrones).toHaveBeenCalledWith('user-1', {
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: null,
      patrones: [],
    });
  });

  it.each(['', '  ', 'x'.repeat(41)])(
    'rechaza un nombre inválido: %j',
    async (nombre) => {
      const repo = makeRepo();
      const patronRepo = makePatronRepo();
      const useCase = new CrearCategoriaUseCase(repo, patronRepo);

      const result = await useCase.execute({
        userId: 'user-1',
        nombre,
        bucket: 'Deseos',
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(NombreCategoriaInvalidoError);
      expect(repo.crearConPatrones).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, 'nope', 'Ingreso', 'SinCategoria'])(
    'rechaza un bucket no asignable: %j',
    async (bucket) => {
      const repo = makeRepo();
      const patronRepo = makePatronRepo();
      const useCase = new CrearCategoriaUseCase(repo, patronRepo);

      const result = await useCase.execute({
        userId: 'user-1',
        nombre: 'Mascotas',
        bucket: bucket,
      });

      expect(result.isFail()).toBe(true);
      expect(result.getError()).toBeInstanceOf(BucketNoAsignableError);
      expect(repo.crearConPatrones).not.toHaveBeenCalled();
    },
  );

  /**
   * categoria-iconografia (CATICO-01/02): validation order is demo → nombre
   * → bucket → icono → uniqueness (design.md Data Flow) — icono runs BEFORE
   * `existeNombre` is ever called.
   */
  it('un icono fuera del allowlist ⇒ 400 ICONO_INVALIDO, existeNombre NUNCA se llama, no se escribe', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: 'not-a-real-icon',
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(IconoCategoriaInvalidoError);
    expect(repo.existeNombre).not.toHaveBeenCalled();
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
  });

  it('un icono allowlisted se persiste verbatim', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: 'paw-print',
    });

    expect(result.isOk()).toBe(true);
    expect(repo.crearConPatrones).toHaveBeenCalledWith('user-1', {
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: 'paw-print',
      patrones: [],
    });
  });

  it('a value CLA-11 dropped is still saved: published app versions offer it (#159)', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Bencina',
      bucket: 'Necesidades',
      icono: 'fuel',
    });

    expect(result.isOk()).toBe(true);
    expect(repo.crearConPatrones).toHaveBeenCalledWith('user-1', {
      nombre: 'Bencina',
      bucket: 'Necesidades',
      icono: 'fuel',
      patrones: [],
    });
  });

  it('icono omitido persiste null (CATICO-02)', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
    });

    expect(repo.crearConPatrones).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ icono: null }),
    );
  });

  it('icono explícito null persiste null igual que omitido', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: null,
    });

    expect(repo.crearConPatrones).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ icono: null }),
    );
  });

  it('rechaza un nombre duplicado, case-insensitive, por usuario (409) — precede la inspección de patrones', async () => {
    const repo = makeRepo({ existeNombre: vi.fn().mockResolvedValue(true) });
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'mascotas',
      bucket: 'Deseos',
      patrones: [{ patron: 'netflix', matchType: 'CONTAINS' }],
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(NombreCategoriaDuplicadoError);
    expect(repo.existeNombre).toHaveBeenCalledWith({
      userId: 'user-1',
      nombre: 'mascotas',
      bucket: 'Deseos',
    });
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
    expect(patronRepo.buscarPorTexto).not.toHaveBeenCalled();
  });

  it('la categoría creada vuelve con patrones: [] (CA-03) cuando no se envían patrones', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
    });

    expect(result.getValue().patrones).toEqual([]);
  });

  it('una lista válida de patrones produce UNA sola llamada a crearConPatrones con los 3 validados', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [
        { patron: '  petco  ', matchType: 'CONTAINS' },
        { patron: 'vet', matchType: 'STARTS_WITH' },
      ],
    });

    expect(result.isOk()).toBe(true);
    expect(repo.crearConPatrones).toHaveBeenCalledTimes(1);
    expect(repo.crearConPatrones).toHaveBeenCalledWith('user-1', {
      nombre: 'Mascotas',
      bucket: 'Deseos',
      icono: null,
      patrones: [
        { patron: 'petco', matchType: 'CONTAINS', prioridad: 100 },
        { patron: 'vet', matchType: 'STARTS_WITH', prioridad: 100 },
      ],
    });
  });

  it('un patrón inválido en el índice 1 ⇒ PatronEnLoteInvalidoError{indice:1}, el repositorio NUNCA se llama', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [
        { patron: 'netflix', matchType: 'CONTAINS' },
        { patron: 'spotify', matchType: 'FUZZY' },
      ],
    });

    expect(result.isFail()).toBe(true);
    const error = result.getError();
    expect(error).toBeInstanceOf(PatronEnLoteInvalidoError);
    expect((error as PatronEnLoteInvalidoError).indice).toBe(1);
    expect((error as PatronEnLoteInvalidoError).causa).toBeInstanceOf(
      MatchTypeInvalidoError,
    );
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
  });

  it('duplicado DENTRO del mismo lote pliega tildes (CLA-17): "cafe" choca con "Café"', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Cafés',
      bucket: 'Deseos',
      patrones: [
        { patron: 'Café', matchType: 'CONTAINS' },
        { patron: 'cafe', matchType: 'CONTAINS' },
      ],
    });

    expect(result.isFail()).toBe(true);
    expect((result.getError() as PatronEnLoteInvalidoError).indice).toBe(1);
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
  });

  it('duplicado case-insensitive DENTRO del mismo lote ⇒ error en la SEGUNDA ocurrencia', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [
        { patron: 'netflix', matchType: 'CONTAINS' },
        { patron: 'Netflix', matchType: 'STARTS_WITH' },
      ],
    });

    expect(result.isFail()).toBe(true);
    const error = result.getError();
    expect(error).toBeInstanceOf(PatronEnLoteInvalidoError);
    expect((error as PatronEnLoteInvalidoError).indice).toBe(1);
    expect((error as PatronEnLoteInvalidoError).causa).toBeInstanceOf(
      PatronDuplicadoError,
    );
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
  });

  it('un patrón que colisiona con el catálogo existente (buscarPorTexto) ⇒ error envuelto con su índice', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo({
      buscarPorTexto: vi.fn().mockResolvedValue(EXISTENTE),
    });
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [{ patron: 'netflix', matchType: 'CONTAINS' }],
    });

    expect(result.isFail()).toBe(true);
    const error = result.getError();
    expect(error).toBeInstanceOf(PatronEnLoteInvalidoError);
    expect((error as PatronEnLoteInvalidoError).indice).toBe(0);
    expect((error as PatronEnLoteInvalidoError).causa).toBeInstanceOf(
      PatronDuplicadoError,
    );
    expect(
      ((error as PatronEnLoteInvalidoError).causa as PatronDuplicadoError)
        .existente,
    ).toEqual(EXISTENTE);
    expect(repo.crearConPatrones).not.toHaveBeenCalled();
  });

  it('prioridad NO es caller-supplied — el default 100 siempre aplica a patrones anidados', async () => {
    const repo = makeRepo();
    const patronRepo = makePatronRepo();
    const useCase = new CrearCategoriaUseCase(repo, patronRepo);

    await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
      patrones: [{ patron: 'netflix', matchType: 'CONTAINS' }],
    });

    expect(repo.crearConPatrones).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        patrones: [
          { patron: 'netflix', matchType: 'CONTAINS', prioridad: 100 },
        ],
      }),
    );
  });
  /**
   * TOCTOU: `existeNombre` dice "libre", pero entre esa lectura y el write
   * otra request crea el mismo par (nombre, bucket). La unique de la BD gana
   * y el adapter la traduce a `NombreCategoriaDuplicadoError` — este use case
   * debe PROPAGARLO tal cual, para que el endpoint responda el MISMO 409 que
   * habría dado el gate de dominio, nunca un 500.
   */
  it('propaga el NombreCategoriaDuplicadoError del port cuando la carrera TOCTOU la gana la unique de la BD', async () => {
    const repo = makeRepo({
      existeNombre: vi.fn().mockResolvedValue(false), // el gate dice "libre"
      crearConPatrones: vi
        .fn()
        .mockResolvedValue(
          Result.fail(new NombreCategoriaDuplicadoError('Mascotas')),
        ),
    });
    const useCase = new CrearCategoriaUseCase(repo, makePatronRepo());

    const result = await useCase.execute({
      userId: 'user-1',
      nombre: 'Mascotas',
      bucket: 'Deseos',
    });

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(NombreCategoriaDuplicadoError);
  });
});
