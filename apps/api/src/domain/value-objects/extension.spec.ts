import { Extension } from './extension';
import { ExtensionNoPermitidaError } from '../errors/extension-no-permitida.error';

describe('Extension', () => {
  it.each([
    ['cartola.xlsx', '.xlsx'],
    ['cartola.pdf', '.pdf'],
    ['CARTOLA.XLSX', '.xlsx'],
    ['cartola.2026.11.Pdf', '.pdf'],
  ])('accepts %s as %s', (nombreArchivo, esperada) => {
    const result = Extension.desdeNombreArchivo(nombreArchivo);

    expect(result.isOk()).toBe(true);
    expect(result.getValue().valor).toBe(esperada);
  });

  it.each([
    ['cartola.xls', '.xls'],
    ['cartola.txt', '.txt'],
    ['cartola.xlsx.exe', '.exe'],
    ['cartola.', '.'],
  ])(
    'rejects %s without throwing and names the extension %s',
    (nombreArchivo, recibida) => {
      const result = Extension.desdeNombreArchivo(nombreArchivo);

      expect(result.isFail()).toBe(true);
      const error = result.getError();
      expect(error).toBeInstanceOf(ExtensionNoPermitidaError);
      expect(error.message).toContain(`"${recibida}"`);
    },
  );

  it('rejects a name with no extension and names the file', () => {
    const result = Extension.desdeNombreArchivo('cartola');

    expect(result.isFail()).toBe(true);
    expect(result.getError()).toBeInstanceOf(ExtensionNoPermitidaError);
    expect(result.getError().message).toContain('cartola');
  });
});
