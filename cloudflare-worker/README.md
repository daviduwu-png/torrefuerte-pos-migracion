# Torre Fuerte Catalogo API (Cloudflare Worker + D1)

API serverless a costo **\$0** (plan Free de Cloudflare) para la consulta movil de precios y stock por vendedores.

## 1. Instalacion y autenticacion (una sola vez)

```bash
cd cloudflare-worker
npm install
npx wrangler login
```

## 2. Crear la base de datos D1 y aplicar el esquema

```bash
npx wrangler d1 create torrefuerte-catalogo
```

Copia el `database_id` que imprime el comando y pegalo en `wrangler.toml`. Luego crea las tablas e indices (incluyendo FTS5):

```bash
npm run db:migrate:remote
```

## 3. Configurar secretos

Genera dos cadenas aleatorias largas (ej. con `openssl rand -hex 32`) y guardalas en Cloudflare:

```bash
npx wrangler secret put SYNC_API_KEY
npx wrangler secret put JWT_SECRET
```

## 4. Desplegar el Worker

```bash
npm run deploy
```

Wrangler te dara tu URL gratuita, por ejemplo:
`https://torrefuerte-catalogo-api.<tu-subdominio>.workers.dev`

## 5. Registrar tu primer vendedor

### Opcion A (recomendada): via API protegida con `SYNC_API_KEY`

```bash
curl -X POST https://torrefuerte-catalogo-api.<tu-subdominio>.workers.dev/api/admin/vendedor \
  -H "Authorization: Bearer TU_SYNC_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"usuario":"mostrador1","nombre":"Juan Perez","pin":"482915"}'
```

### Opcion B: directo en D1 SQL

```bash
# 1) Genera el hash PBKDF2 del PIN de 6 digitos
npm run hash-pin -- 482915

# 2) Inserta en D1 reemplazando <HASH>
npx wrangler d1 execute torrefuerte-catalogo --remote \
  --command "INSERT INTO vendedores (usuario, nombre, pin_hash) VALUES ('mostrador1', 'Juan Perez', '<HASH>');"
```

## 6. Revocar acceso o cambiar PIN al instante

- **Via API (`POST /api/admin/vendedor`):** enviar `{"usuario":"mostrador1","activo":false}` o `{"usuario":"mostrador1","pin":"654321"}` (incrementa `token_version` automaticamente e invalida cualquier sesion activa al instante).
- **Via consola D1 en Cloudflare:**
  ```sql
  UPDATE vendedores SET activo = 0, token_version = token_version + 1 WHERE usuario = 'mostrador1';
  ```

## Endpoints disponibles

| Metodo y Ruta | Autenticacion | Descripcion |
| --- | --- | --- |
| `GET /api/health` | Publica | Verifica que el Worker responda |
| `POST /api/login` | Usuario + PIN (6 digitos) | Valida PIN (PBKDF2), aplica rate limit (5 fallos = bloqueo 15 min) y devuelve JWT |
| `GET /api/buscar?q=...` | `Bearer <JWT>` | Valida `activo=1` y `token_version` en D1; busca exacto por codigo + FTS5 por nombre/marca (max 25 resultados) |
| `POST /api/sync/catalogo` | `Bearer <SYNC_API_KEY>` | Recibe `{ productos: [...], eliminados: [...] }` (max 250 por lote) y actualiza D1 en transaccion |
| `POST /api/admin/vendedor` | `Bearer <SYNC_API_KEY>` | Crea/actualiza vendedor, cambia PIN, activa/desactiva y revoca sesiones |

