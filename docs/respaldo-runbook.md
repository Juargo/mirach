# Runbook: respaldo y restauración de la base

Cómo sacar un respaldo cifrado de la base de producción y cómo probar que se restaura. Los scripts son `respaldo:crear` y `respaldo:verificar`, de `apps/api` (#153). Las reglas vienen de ADR-002 §5 y §6, y la regla de la clave de cifrado de ADR-009.

| Script | Qué hace | Toca producción |
|--------|----------|-----------------|
| `respaldo:crear` | Saca un volcado del esquema `public`, lo cifra con `age` y escribe un manifiesto con las filas y la huella de cada tabla | Solo lee, dentro de una transacción `READ ONLY` |
| `respaldo:verificar` | Restaura el volcado en un PostgreSQL desechable, lo compara con el manifiesto y descifra cada columna cifrada | No: nunca se conecta a producción |

Ninguno de los dos scripts carga `apps/api/.env`. Si falta una variable, el script se detiene; así no puede respaldar `mirach_dev` sin que nadie lo note. Tampoco imprimen claves, la cadena de conexión ni datos de la base: solo el host, el nombre de la base y el conteo de filas por tabla.

## Cuándo se hace

Lo fija ADR-002:

- **Mientras dure el plan gratis de Supabase**, que no incluye respaldos diarios: un respaldo antes de cada migración de producción y uno cada semana mientras haya usuarios de prueba (§6). El RPO real es el último respaldo manual.
- **Una verificación** (restaurar y comparar) antes del lanzamiento, y después cada seis meses (§5).
- **Con Supabase Pro** los respaldos diarios pasan a ser de Supabase. La verificación cada seis meses sigue.

Cuántos respaldos se conservan y por cuánto tiempo no está decidido todavía.

## 1. Preparar la máquina (una sola vez)

### Herramientas

| Herramienta | La usa | Para qué |
|-------------|--------|----------|
| `pg_dump` | `respaldo:crear` | Sacar el volcado |
| `age` | los dos | Cifrar y descifrar |
| `age-keygen` | este paso | Crear el par de claves |
| `initdb`, `pg_ctl`, `pg_restore` | `respaldo:verificar` | Crear el PostgreSQL desechable y restaurar en él |

En macOS: `brew install age postgresql@<versión>`.

Las versiones tienen que calzar: `pg_dump` se niega a volcar un servidor de una versión mayor más nueva que la suya, y `pg_restore` no lee un volcado de una versión más nueva. Antes del primer respaldo se comparan las dos:

```sh
pg_dump --version
psql "$DIRECT_URL" -c 'SHOW server_version'   # con DIRECT_URL cargada como en el paso 2
```

`initdb`, `pg_ctl` y `pg_restore` tienen que ser de la misma instalación que `pg_dump`, o de una más nueva.

### Par de claves de `age`

El respaldo se cifra con la clave pública y solo se abre con la privada. La privada es tan crítica como `ENCRYPTION_KEY`: si se pierde, ningún respaldo vuelve a leerse.

```sh
mkdir -p ~/.config/mirach-respaldos && chmod 700 ~/.config/mirach-respaldos
age-keygen -o ~/.config/mirach-respaldos/clave-age.txt
chmod 600 ~/.config/mirach-respaldos/clave-age.txt
age-keygen -y ~/.config/mirach-respaldos/clave-age.txt   # muestra la clave pública, age1...
```

- **La clave pública** (`age1...`) no es secreta. Es el valor de `RESPALDO_AGE_RECIPIENT`.
- **La clave privada** se guarda además en el gestor de contraseñas, junto a la copia de `ENCRYPTION_KEY` (ADR-002 §5). Nunca va al repositorio ni a Render.

### Copia offline de `ENCRYPTION_KEY`

`respaldo:verificar` descifra con la copia de `ENCRYPTION_KEY` guardada en el gestor de contraseñas, no con la del panel de Render. Esa es la copia que usaría una recuperación real; si no descifra, el respaldo no sirve aunque restaure bien. Si esa copia no existe, crearla es el primer paso.

## 2. Sacar un respaldo

1. Cargar la conexión sin que quede en el historial de la shell. `DIRECT_URL` es la de producción del panel de Render. Tiene que ir por la **conexión directa o el pooler de sesión (puerto 5432)**: el script rechaza el pooler de transacciones (6543), porque no mantiene la misma foto de la base durante el volcado.

   ```sh
   read -rs DIRECT_URL && export DIRECT_URL
   export RESPALDO_AGE_RECIPIENT=age1...      # la clave pública del paso 1
   # Opcional: export RESPALDO_DIR=...        # por defecto ~/mirach-respaldos
   ```

2. Correr el script desde la raíz del repositorio:

   ```sh
   pnpm api respaldo:crear
   ```

3. Revisar la salida. La primera línea, `origen: <host>/<base>`, tiene que nombrar el host de producción. Al final, el script lista las filas de cada tabla y la ruta del archivo:

   ```text
   respaldo: ~/mirach-respaldos/mirach-<fecha>.dump.age
   ```

4. Cerrar la sesión de la shell, o hacer `unset DIRECT_URL`.

Cada respaldo son dos archivos con el mismo nombre base: `.dump.age`, el volcado cifrado, y `.json`, el manifiesto con la fecha, el sha256 del archivo y las filas y la huella md5 de cada tabla. El manifiesto no tiene datos de las personas. Los dos se guardan juntos: sin el manifiesto, `respaldo:verificar` no corre.

El volcado pasa de `pg_dump` a `age` sin escribirse en claro en el disco. Si el script se corta o se interrumpe con Ctrl+C, borra el archivo a medias (`.parcial`).

## 3. Verificar un respaldo

1. Cargar las dos variables:

   ```sh
   export RESPALDO_AGE_IDENTITY=~/.config/mirach-respaldos/clave-age.txt
   read -rs ENCRYPTION_KEY && export ENCRYPTION_KEY   # la copia del gestor de contraseñas
   ```

2. Correr el script con la **ruta absoluta** del volcado. `pnpm api` corre en `apps/api`, así que una ruta relativa se resuelve desde ahí:

   ```sh
   pnpm api respaldo:verificar ~/mirach-respaldos/mirach-<fecha>.dump.age
   ```

3. Leer el resultado. El script:
   1. compara el sha256 del archivo con el del manifiesto;
   2. crea un PostgreSQL propio en una carpeta temporal, que solo escucha en un socket dentro de esa carpeta;
   3. descifra el volcado y lo restaura ahí;
   4. compara las filas y la huella de cada tabla con el manifiesto;
   5. descifra cada `User.email`, `User.appleRefreshToken`, `Account.numeroCuenta` y `Transaccion.descripcion`, y recalcula los índices ciegos de correo y número de cuenta;
   6. borra la carpeta y el servidor al terminar, también tras un error o Ctrl+C.

   La última línea es `RESULTADO: correcto` o `RESULTADO: con fallas`. El resultado es correcto solo si el contenido es idéntico al origen, ninguna columna cifrada falla y al menos un valor se descifró: una base vacía no prueba nada sobre la clave.

4. `unset ENCRYPTION_KEY`.

## 4. Si algo falla

| Mensaje | Causa probable | Qué hacer |
|---------|----------------|-----------|
| `Falta DIRECT_URL o no es una URL válida.` | La variable no está cargada en esta shell | Repetir el paso 2.1 |
| `DIRECT_URL debe empezar con postgresql://.` | Se pegó otra cosa, por ejemplo la URL del panel | Copiar la cadena de conexión de PostgreSQL |
| `DIRECT_URL apunta al pooler de transacciones (puerto 6543)…` | Se copió la URL del pooler de transacciones | Usar la conexión directa o el pooler de sesión (5432) |
| `Falta RESPALDO_AGE_RECIPIENT (clave pública age1...).` | Falta la clave pública o no empieza con `age1` | `age-keygen -y` sobre la clave privada |
| `Falta RESPALDO_AGE_IDENTITY (ruta de la clave privada).` | Falta la ruta de la clave privada | Repetir el paso 3.1 |
| `Falta ENCRYPTION_KEY (base64, 32 bytes exactos).` | La clave no está cargada o está incompleta | Copiarla de nuevo desde el gestor de contraseñas |
| `El archivo no coincide con el sha256 de su manifiesto.` | El volcado se corrompió o no es el de ese manifiesto | No usar ese respaldo; sacar uno nuevo |
| `server version mismatch` de `pg_dump` | El `pg_dump` local es más antiguo que el servidor | Instalar la versión de PostgreSQL del servidor (paso 1) |
| `contenido: N diferencias` | La copia no es igual al origen | Ver la sección siguiente |
| `<columna>: N bien, M con falla` con M > 0 | La copia de `ENCRYPTION_KEY` no es la que cifró esos datos | Ver la sección siguiente |

### `RESULTADO: con fallas`

Un resultado con fallas significa que **ese respaldo no sirve para recuperar**. Se trata como incidente:

1. No borrar el respaldo anterior que sí verificó.
2. Si fallan columnas cifradas: comparar la copia offline de `ENCRYPTION_KEY` con la de Render, sin mostrar ninguna de las dos. Si son distintas, la copia offline está mal y hay que reemplazarla con la de Render antes de que haga falta. Una clave perdida deja los campos cifrados irrecuperables (ADR-002 §5).
3. Si hay diferencias de contenido: sacar un respaldo nuevo y verificarlo. Si se repiten, abrir un issue con la salida del script. La salida no incluye datos de las personas, así que se puede pegar.

## 5. Recuperación real (sin probar)

Los scripts prueban que un respaldo se restaura en una base desechable; **no restauran producción**. Restaurar sobre Supabase todavía no tiene procedimiento probado. El objetivo de ADR-002 §5, con plan pagado, es volver en 4 horas: restaurar el respaldo y volver a desplegar en Render. Antes de necesitarlo hay que decidir y probar:

- en qué base se restaura: el mismo proyecto de Supabase o uno nuevo;
- cómo se detiene el API mientras dura la restauración;
- el comando de restauración, el mismo descifrado con `age` que usa `respaldo:verificar`, hacia `pg_restore` contra la base de destino;
- cómo se aplican las migraciones de Prisma posteriores al respaldo.

## Registro

Primera corrida contra producción: pendiente (#409). Al hacerla, anotar aquí la fecha, la versión del API y el resultado de `respaldo:verificar`.
