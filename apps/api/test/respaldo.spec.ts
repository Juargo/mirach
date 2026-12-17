import {
  comparar,
  leerConexion,
  verificarCifrado,
  type FilasCifradas,
  type Huellas,
} from '../scripts/respaldo-comun';
import { AesGcmCryptoService } from '../src/infrastructure/persistence/aes-gcm-crypto.service';
import { HmacBlindIndexService } from '../src/infrastructure/persistence/hmac-blind-index.service';
import { deriveBlindIndexKey } from '../src/composition/derive-blind-index-key';

/** Backup tooling (#153): the rules that need no database. */

describe('leerConexion', () => {
  it('passes the connection as PG* variables and requires TLS on a remote host', () => {
    expect(
      leerConexion('postgresql://user.ref:p%40ss@db.example.com:5432/postgres'),
    ).toEqual({
      PGHOST: 'db.example.com',
      PGPORT: '5432',
      PGUSER: 'user.ref',
      PGPASSWORD: 'p@ss',
      PGDATABASE: 'postgres',
      PGSSLMODE: 'require',
    });
  });

  it('does not require TLS on localhost', () => {
    expect(
      leerConexion('postgresql://u:p@localhost/mirach_dev').PGSSLMODE,
    ).toBe('prefer');
  });

  it('rejects the transaction pooler, which cannot hold a snapshot', () => {
    expect(() =>
      leerConexion('postgresql://u:secreto@pooler.example.com:6543/postgres'),
    ).toThrow(/6543/);
  });

  it.each([undefined, '', 'u:secreto@host/db', 'https://u:secreto@host/db'])(
    'rejects %s without echoing it',
    (url) => {
      let mensaje = '';
      try {
        leerConexion(url);
      } catch (error) {
        mensaje = (error as Error).message;
      }
      expect(mensaje).toMatch(/DIRECT_URL/);
      expect(mensaje).not.toContain('secreto');
    },
  );
});

describe('comparar', () => {
  const origen: Huellas = {
    User: { filas: 2, md5: 'a' },
    Transaccion: { filas: 5, md5: 'b' },
  };

  it('finds no difference between equal fingerprints', () => {
    expect(comparar(origen, structuredClone(origen))).toEqual([]);
  });

  it('reports a missing row, changed content, a missing table and an extra one', () => {
    expect(
      comparar(origen, { ...origen, User: { filas: 1, md5: 'a' } }),
    ).toEqual(['User: 2 filas en el origen, 1 en la copia']);
    expect(
      comparar(origen, { ...origen, User: { filas: 2, md5: 'z' } }),
    ).toEqual(['User: mismo número de filas, contenido distinto']);
    expect(comparar(origen, { User: origen.User })).toEqual([
      'Transaccion: falta en la copia',
    ]);
    expect(comparar({ User: origen.User }, origen)).toEqual([
      'Transaccion: no estaba en el origen',
    ]);
  });
});

describe('verificarCifrado', () => {
  const clave = Buffer.alloc(32, 7);
  const crypto = new AesGcmCryptoService(clave);
  const blindIndex = new HmacBlindIndexService(deriveBlindIndexKey(clave));

  const filas = (): FilasCifradas => ({
    usuarios: [
      {
        email: crypto.encrypt('ana@example.com'),
        emailBlindIndex: blindIndex.compute('ana@example.com'),
        appleRefreshToken: crypto.encrypt('token'),
      },
      { email: null, emailBlindIndex: null, appleRefreshToken: null },
    ],
    cuentas: [
      {
        numeroCuenta: crypto.encrypt('123456'),
        numeroCuentaBlindIndex: blindIndex.compute('123456'),
      },
    ],
    transacciones: [{ descripcion: crypto.encrypt('Café') }],
  });

  it('counts what it decrypted, skipping nulls', () => {
    expect(verificarCifrado(filas(), clave)).toEqual({
      'User.email': { ok: 1, fallas: 0 },
      'User.emailBlindIndex': { ok: 1, fallas: 0 },
      'User.appleRefreshToken': { ok: 1, fallas: 0 },
      'Account.numeroCuenta': { ok: 1, fallas: 0 },
      'Account.numeroCuentaBlindIndex': { ok: 1, fallas: 0 },
      'Transaccion.descripcion': { ok: 1, fallas: 0 },
    });
  });

  it('fails every value with another key', () => {
    const resultado = verificarCifrado(filas(), Buffer.alloc(32, 8));
    for (const columna of Object.values(resultado)) {
      expect(columna).toEqual({ ok: 0, fallas: 1 });
    }
  });

  it('fails plain text and a blind index that does not match its value', () => {
    const datos = filas();
    datos.transacciones.push({ descripcion: 'en claro' });
    datos.cuentas[0].numeroCuentaBlindIndex = blindIndex.compute('999');
    const resultado = verificarCifrado(datos, clave);
    expect(resultado['Transaccion.descripcion']).toEqual({ ok: 1, fallas: 1 });
    expect(resultado['Account.numeroCuentaBlindIndex']).toEqual({
      ok: 0,
      fallas: 1,
    });
  });
});
