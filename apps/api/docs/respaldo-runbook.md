# Respaldo y restauración — runbook

Cómo tomar un respaldo cifrado de la base de producción y comprobar que se puede restaurar (ADR-002 §5 y §6, RNF-FIA-002).

| Comando | Qué hace | Toca producción |
|---------|----------|-----------------|
| `pnpm api respaldo:crear` | Vuelca el esquema `public` con `pg_dump`, lo cifra con `age` al vuelo y guarda al lado un manifiesto con la cantidad de filas y una huella de cada tabla | Sí, solo lectura |
| `pnpm api respaldo:verificar <archivo>` | Restaura en un PostgreSQL temporal, compara cada tabla con el manifiesto, descifra todas las columnas cifradas y recalcula los índices ciegos | No |

Ninguno lee `.env` ni muestra datos, claves o cadenas de conexión. El PostgreSQL temporal no abre ningún puerto de red y se borra al terminar, también si falla o se interrumpe.

## Cuándo

- **Crear:** antes de cada migración y cada semana mientras la base siga en el plan gratis (ADR-002 §6).
- **Verificar:** antes del lanzamiento y luego cada seis meses (ADR-002 §5).

## Preparación (una sola vez)

1. Instalar las herramientas: `brew install postgresql@17 age`. La versión de `pg_dump` debe ser igual o mayor que la del servidor.
2. Crear el par de claves: `age-keygen -o ~/.config/mirach-respaldo.txt`. El comando muestra la clave pública (`age1...`).
3. Guardar el contenido de ese archivo en el gestor de contraseñas. **Sin la clave privada, los respaldos no se pueden abrir.**
4. Comprobar que `ENCRYPTION_KEY` también está en el gestor de contraseñas.

## Crear un respaldo

En una terminal propia, no en la sesión de un asistente. `read -rs` evita que el secreto quede en el historial.

```bash
read -rs "DIRECT_URL?DIRECT_URL: "; export DIRECT_URL    # zsh; pegar y Enter
export RESPALDO_AGE_RECIPIENT=$(age-keygen -y ~/.config/mirach-respaldo.txt)
pnpm api respaldo:crear
unset DIRECT_URL
```

`DIRECT_URL` es la conexión directa o el pooler de sesión (puerto 5432). El pooler de transacciones (6543) se rechaza.

Quedan dos archivos en `~/mirach-respaldos` (o en `RESPALDO_DIR`): `mirach-<fecha>.dump.age` y `mirach-<fecha>.json`. Van siempre juntos.

## Verificar un respaldo

`ENCRYPTION_KEY` se toma del gestor de contraseñas, no de Render: así se prueba también la copia que se usaría en una pérdida real.

```bash
read -rs "ENCRYPTION_KEY?ENCRYPTION_KEY: "; export ENCRYPTION_KEY
export RESPALDO_AGE_IDENTITY=~/.config/mirach-respaldo.txt
pnpm api respaldo:verificar "$(ls -t ~/mirach-respaldos/*.dump.age | head -1)"   # el más reciente; o la ruta exacta que mostró respaldo:crear
unset ENCRYPTION_KEY
```

Está bien si termina en `RESULTADO: correcto`. La salida solo tiene cantidades, así que se puede pegar en un issue como constancia.

| Salida | Qué significa |
|--------|---------------|
| `con falla` en todas las columnas | La `ENCRYPTION_KEY` no es la de producción. Es grave si vino del gestor de contraseñas: corregir esa copia de inmediato |
| `con falla` en algunas filas | Hay filas dañadas o escritas con otra clave |
| `contenido: N diferencias` | La restauración no reprodujo el origen; no confiar en ese respaldo |
| `no coincide con el sha256` | El archivo se dañó o se cambió después de crearlo |

## Borrar respaldos viejos

Un respaldo conserva los datos de las cuentas que se eliminaron después de tomarlo. ADR-009 fija una rotación de 7 días para los respaldos: borrar los dos archivos cuando haya uno más nuevo y verificado.

## Recuperación real

`respaldo:verificar` no deja una base en pie. Para recuperar producción, restaurar en un proyecto nuevo y **vacío** de Supabase:

```bash
age -d -i ~/.config/mirach-respaldo.txt <archivo.dump.age> \
  | pg_restore --exit-on-error --no-owner --no-privileges --clean --if-exists -d "$DESTINO_URL"
```

`--clean` borra el esquema `public` del destino: nunca apuntarlo a una base con datos. Después, cambiar `DATABASE_URL` y `DIRECT_URL` en Render, mantener la misma `ENCRYPTION_KEY` y confirmar que la Data API siga desactivada en el proyecto nuevo. Este último paso contra Supabase no se ha ensayado.
