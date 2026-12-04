# Sincronizacion en la Nube Multi-Sucursal (Feature Beta)

> **Estado actual:** `BETA - DESHABILITADO POR DEFECTO`  
> **Prioridad actual:** Operacion 100% local en SQLite + respaldos opcionales a Cloudflare R2.  
> **Arquitectura objetivo:** **AWS Serverless con costo \$0 permanente (Always Free Tier)**, en sustitucion del prototipo previo en Hetzner (VPS/Docker), el cual fue descartado.

---

## 1. Garantias para la operacion local (sin riesgos)

Mientras este modulo permanezca en fase **Beta**, se aplicaron las siguientes protecciones para garantizar que ningun cambio en la nube afecte el funcionamiento local del POS:

1. **Sin worker en segundo plano:**  
   En `src-tauri/src/lib.rs` no se inicia `start_background_sync`, por lo que no se abre ninguna conexion secundaria a SQLite ni existe riesgo de bloqueos (`SQLITE_BUSY`) durante ventas o cortes.
2. **Sin envio de datos ni peticiones HTTP:**  
   En `src-tauri/src/cloud/sync.rs` la constante `CLOUD_SYNC_BETA_ENABLED` esta fija en `false`. No se realiza ninguna peticion `PUSH` ni `PULL`.
3. **Sin triggers de cola activos:**  
   Al iniciar la base de datos (`src-tauri/src/db/migrations.rs`), se ejecuta `disable_beta_sync_triggers`, que elimina automaticamente cualquier trigger experimental previo (`trg_*_insert`, `trg_*_update`, `trg_*_delete`) y limpia eventos pendientes en `sync_queue`.  
   Esto evita sobrecarga en escrituras locales y previene errores de `NOT NULL` en `sync_queue`.
4. **Control bloqueado en la UI:**  
   En *Configuracion -> Sistema* (`src/pages/admin/configuracion/SistemaConfig.tsx`), el modulo **Nube Multi-Sucursal** aparece marcado como **Beta · Proximamente** con el interruptor deshabilitado y `CLOUD_SYNC_ENABLED` forzado a `"0"`.
5. **Respaldos en Cloudflare R2 intactos:**  
   El sistema de respaldos cifrados hacia Cloudflare R2 (`src-tauri/src/cloud/mod.rs`) es completamente independiente y continua operando normalmente.

---

## 2. Que quedo preparado en el proyecto

Para no perder el avance estructural, se conservaron unicamente las piezas inocuas para SQLite local:

- **Columna `sync_uuid` (TEXT + indice unico)** en las 10 tablas principales:  
  `producto`, `ticket`, `cliente`, `categoria`, `usuario`, `devolucion`, `cuenta_por_cobrar`, `cotizacion`, `pedido_proveedor`, `apartado`.
- **Trigger ligero `trg_<tabla>_auto_uuid`:** genera un UUIDv4 automaticamente en registros nuevos si `sync_uuid` es `NULL`. No afecta `id` ni `last_insert_rowid()`.
- **Tabla `sync_queue`:** creada en `src-tauri/src/db/mod.rs` (permanece vacia mientras este en Beta).
- **Claves de configuracion base:** `CLOUD_SYNC_ENABLED` (`'0'`), `LAST_SYNC_EVENT_ID` (`'0'`) y `SYNC_API_KEY` (`''`).
- **Base del protocolo cliente:** `src-tauri/src/cloud/sync.rs` (preparado para leer `CLOUD_SYNC_ENDPOINT` dinamicamente).

---

## 3. Opciones de arquitectura objetivo: Serverless Gasto \$0 (Always Free)

Se descarto mantener un VPS 24/7 en Hetzner y tambien se descartan servicios cuya capa gratuita vence a los 12 meses (como AWS RDS, Aurora o API Gateway).  
Actualmente hay **dos alternativas evaluadas**, ambas con costo **\$0 permanente** y compatibles con el protocolo `PUSH`/`PULL` local en SQLite:

---

### Opcion A: AWS Serverless (Lambda + Function URL + DynamoDB)

```text
[Tauri POS (SQLite Local)]
        |  HTTPS directo (lotes / batch)
        v
[AWS Lambda Function URL]            <- Always Free: sin costo extra por URL HTTPS
        |  Validacion de API Key / HMAC dentro de Lambda
        v
[AWS Lambda (Rust / cargo-lambda)]   <- Always Free: 1,000,000 invocaciones/mes + 400,000 GB-s/mes
        |
        v
[Amazon DynamoDB (Provisioned)]      <- Always Free: 25 GB + 25 WCU + 25 RCU permanentes
```

- **Por que DynamoDB si el POS usa SQLite:** Lambda es efimera (no conserva disco local entre ejecuciones) y la nube solo actua como un buzon de eventos JSON (`tabla`, `registro_id`, `accion`, `datos`), no necesita replicar el esquema relacional completo.
- **Reglas para gasto \$0:** usar Function URL (evita costo de API Gateway tras 12 meses), mantener DynamoDB en modo Provisioned <= 25 WCU/RCU, activar TTL para purgar eventos antiguos, no usar VPC/NAT Gateway y configurar una alerta Zero-Spend en AWS Budgets.

**Pros:**
- Capa gratuita muy amplia en almacenamiento (25 GB permanentes) y volumen de invocaciones (1M/mes).
- Permite escribir el backend en **Rust** (`cargo-lambda`) compartiendo tipos con Tauri.
- Escala a cargas muy altas sin rediseno si el proyecto crece a decenas de sucursales.
- TTL nativo en DynamoDB para limpiar automaticamente el historial sincronizado.

**Contras:**
- Es NoSQL (no es SQLite): si en el futuro quieres correr consultas SQL o reportes web directos contra la nube, es mas limitado.
- Administrar un segundo proveedor cloud (AWS + Cloudflare R2) con sus propias credenciales, IAM y alertas de facturacion.
- Si accidentalmente se supera la capa gratuita (ej. mala configuracion o bucle de peticiones), AWS cobra automaticamente a la tarjeta registrada.
- Requiere mayor configuracion inicial (IAM, politicas, budgets, empaquetado de Lambda).

---

### Opcion B: Cloudflare Serverless (Cloudflare Workers + Cloudflare D1)

```text
[Tauri POS (SQLite Local)]
        |  HTTPS directo (lotes / batch)
        v
[Cloudflare Workers]                 <- Free: 100,000 peticiones/dia (~3M/mes)
        |  Validacion de API Key / Bearer Token
        v
[Cloudflare D1 (SQLite Serverless)]  <- Free: 5 GB almacenamiento, 5M lecturas/dia, 100k escrituras/dia
```

- **Mismo ecosistema que R2:** todo vive en la misma cuenta de Cloudflare junto con tus respaldos de R2.
- **SQLite real en la nube:** D1 utiliza el motor SQLite, por lo que las consultas, tipos de datos y migraciones son casi identicos a los del POS local.

**Pros:**
- **Todo en un solo lugar:** Workers + D1 + R2 en la misma cuenta y panel de Cloudflare.
- **SQLite nativo:** misma sintaxis SQL que el POS local; facilita crear un panel web o reportes en la nube en el futuro si se requiere.
- **Sin cobro sorpresa en plan Free:** si se alcanza el limite diario de 100,000 escrituras o peticiones en el plan gratuito, simplemente devuelve error/limite sin generar factura automatica (a diferencia de AWS).
- Despliegue muy rapido y sencillo con Wrangler CLI, y latencia minima (edge) casi sin cold starts.

**Contras:**
- Limite de almacenamiento menor en capa gratuita (5 GB en D1 frente a 25 GB en DynamoDB), aunque para un POS de texto/ventas 5 GB alcanzan para anos.
- Limite diario de **100,000 filas escritas por dia** en plan gratuito: requiere enviar cambios en lotes ordenados y evitar escrituras redundantes (con batching normal de un POS sobra margen).
- Los Workers se escriben principalmente en TypeScript/JavaScript (aunque soportan Rust via WebAssembly, el soporte de D1 es mas directo en TS).
- No tiene TTL automatico integrado como DynamoDB (la limpieza de eventos viejos se hace con un Cron Trigger gratuito de Workers).

---

### Comparativa rapida (Gasto \$0 permanente)

| Criterio | Opcion A: AWS (Lambda + DynamoDB) | Opcion B: Cloudflare (Workers + D1) |
| --- | --- | --- |
| **Motor en la nube** | NoSQL (DynamoDB) | SQLite nativo (D1) |
| **Almacenamiento gratis** | 25 GB permanentes | 5 GB permanentes |
| **Peticiones gratis** | 1,000,000 / mes | 100,000 / dia (~3,000,000 / mes) |
| **Riesgo de cobro por error** | Medio (cobra si se excede; requiere AWS Budgets) | Nulo en plan Free (bloquea al llegar al limite) |
| **Integracion con R2** | Proveedores separados | Mismo ecosistema Cloudflare |
| **Complejidad de setup** | Media-Alta (IAM, Budgets, Lambda) | Baja (Wrangler + D1) |
| **Ideal si...** | Quieres Rust en backend y mayor margen de GB | Quieres SQLite en la nube, cero cobros sorpresa y todo en Cloudflare |

### Recomendacion comun para ambas opciones
- **Agrupacion por lotes (Batching):** en lugar de hacer polling cada 10 segundos, sincronizar en intervalos configurables (ej. cada 60-300 segundos o al cerrar venta/corte) enviando hasta 50-100 cambios por peticion (`POST /sync/push`) y descargando por cursor incremental (`GET /sync/pull?after_id=...`).
- **Respaldos completos de BD:** siguen en **Cloudflare R2** (10 GB gratis y sin cargos de salida/egress).

---

## 4. Checklist antes de reactivar Cloud Sync en el futuro

Antes de cambiar `CLOUD_SYNC_BETA_ENABLED = true` y habilitar el interruptor en la UI:

- [ ] Activar `PRAGMA journal_mode = WAL;` y `PRAGMA busy_timeout = 5000;` en SQLite antes de permitir conexiones concurrentes.
- [ ] Reemplazar el esquema de dos triggers `AFTER INSERT` por un unico trigger o generacion de UUID desde Rust antes del `INSERT` (evitando condiciones de carrera en el orden de ejecucion de triggers de SQLite).
- [ ] Guardar `SYNC_API_KEY` en archivo cifrado (igual que las credenciales de Cloudflare R2) y no en texto plano en `configuracion`.
- [ ] Elegir y desplegar el backend serverless definitivo (**Opcion A:** AWS Lambda + Function URL + DynamoDB + alerta Zero-Spend en AWS Budgets; o **Opcion B:** Cloudflare Workers + Cloudflare D1 + Cron Trigger de limpieza).
- [ ] Definir estrategia de resolucion de conflictos (especialmente en `stock` de `producto` mediante deltas/movimientos en lugar de sobrescritura directa).
- [ ] Probar flujo completo `PUSH` / `PULL` entre dos instancias locales antes de liberar a produccion.

---

## 5. Consulta de precios web para vendedores (movil)

> **Estado:** `IMPLEMENTADO Y ACTIVO` (`src-tauri/src/cloud/catalogo.rs`, `cloudflare-worker/`, `web-consulta/`). **Costo real: \$0 MXN (Cloudflare Free).**

**Objetivo:** una pagina web ligera (PWA) para que los vendedores consulten **precio publico, mayoreo, stock y codigo** de un producto desde su celular, dentro o fuera del local, sin instalar nada y sin exponer la base de datos del POS.

### Arquitectura implementada (todo en Cloudflare Free, misma cuenta que R2)

```text
[Tauri POS (SQLite local)]  --- fuente de verdad, sigue 100% offline-first
        |  PUSH unidireccional incremental (lotes de 250, debounce 60-180 s)
        |  + reintento automatico con backoff (2, 5, 10, 15 min) ante fallos de red
        v
[Cloudflare Worker /api]    <- valida SYNC_API_KEY (Bearer) / JWT de vendedor; Free: 100,000 req/dia
        |
        v
[Cloudflare D1 (SQLite)]    <- `catalogo_publico` + `catalogo_fts` (FTS5) + `vendedores` + `login_intentos`
        ^
        |  GET /api/buscar?q=...   (Cache-Control: private, max-age=15 + cache 20 s en PWA)
[Cloudflare Pages (PWA)]    <- `web-consulta/` (React + Vite, hosting gratis, HTTPS incluido)
        ^
        |
 [Celular del vendedor]     <- login con usuario + PIN de 6 digitos (JWT revocable)
```

### Decisiones implementadas

1. **Sincronizacion de un solo sentido (POS -> nube):** la web es solo lectura; no hay conflictos ni depende del modulo multi-sucursal bidireccional (`CLOUD_SYNC_BETA_ENABLED` sigue en `false`). Utiliza `producto.actualizado_en` + trigger selectivo `trg_producto_catalogo_update` y la cola `catalogo_web_eliminados`.
2. **Publicar solo los 8 campos publicos:** `sync_uuid`, `nombre`, `codigo_barras`, `codigo_interno`, `marca`, `tipo_medida`, `precio_venta`, `precio_mayoreo`, `stock` y `actualizado_en`. **Nunca** se envian `precio_compra`, `precio_distribuidor`, `proveedor`, `facturable`, clientes ni tickets.
3. **Eventos que disparan publicacion automatica (con debounce 60-180 s):**
   - Alta, edicion y eliminacion de productos (`ingresar_producto`, `guardar_producto`, `eliminar_producto`).
   - Importacion masiva Truper (`importar_productos_truper`, solo filas con cambios reales en los 8 campos).
   - Ventas y devoluciones (`generar_ticket`, `procesar_devolucion`).
   - Apartados / creditos y cancelaciones (`crear_apartado`, `cancelar_apartado`).
   - Recepcion de pedidos a proveedor (`recibir_pedido`) y asignacion de codigo de barras (`asignar_codigo_barras`).
   - Al arrancar el POS (`programar_publicacion_al_inicio`, 0 peticiones HTTP si no hay cambios pendientes).
4. **Ahorro maximo de cuota D1 (costo \$0):**
   - El trigger local `trg_producto_catalogo_update` ignora ediciones sin cambio real (`WHEN OLD.x IS NOT NEW.x`) y campos privados.
   - En D1, `trg_catalogo_au` solo reindexa FTS5 si cambian `nombre`, `marca` o codigos; los cambios de **precio** o **stock** escriben 1 sola fila (~70% menos escrituras).
   - Lotes de hasta `250` productos (`BATCH_SIZE = 250`) y `ON CONFLICT(sync_uuid) DO UPDATE ... WHERE ... IS NOT excluded...`.
   - En cortes temporales de red o errores HTTP 5xx/429, el POS reintenta automaticamente en `2, 5, 10 y 15 min` sin duplicar tareas ni gastar peticiones si el catalogo ya quedo al dia.
5. **Autenticacion y seguridad gratuita:** usuario + PIN numerico de 6 digitos (hash en D1), JWT con `token_version` revocable desde *Configuracion -> Sistema -> Portal Catalogo Web Movil* (`CatalogoWebConfigCard.tsx`), `SYNC_API_KEY` cifrada en disco y rate limiting en D1 (`login_intentos`).
6. **Escaner de codigo de barras e indicador de frescura:** escaneo desde camara en `web-consulta/src/components/BarcodeScanner.tsx` y etiqueta *"Actualizado hace X min"* en `ProductoCard.tsx`.
7. **Nota sobre restauracion de respaldos:** si se restaura un respaldo antiguo de SQLite (`restaurar_base_datos`), el POS invalida la cache de configuracion y muestra un aviso para ejecutar **"Subida Completa"** desde *Configuracion -> Sistema* y realinear D1 con la base restaurada sin consumir escrituras de forma imprevista.

### Estado de implementacion

- [x] Proyecto Cloudflare configurado (`cloudflare-worker/` con Worker + D1 + FTS5 + rate limiting).
- [x] Motor en Rust (`src-tauri/src/cloud/catalogo.rs`) con comandos `publicar_catalogo`, `obtener_config_catalogo_web`, `guardar_config_catalogo_web` y `administrar_vendedor_web`.
- [x] Disparo automatico con debounce (60-180 s), `max_wait` y reintento con backoff exponencial en todas las mutaciones de inventario/precios.
- [x] PWA movil (`web-consulta/`) con buscador, cache local de 20 s, escaner de codigo de barras e indicador de frescura.
- [x] Autenticacion por vendedor (PIN de 6 digitos, JWT revocable) y gestion desde la UI del POS (`CatalogoWebConfigCard.tsx`).
- [ ] (Opcional) Configurar alertas de uso en el panel de Cloudflare si el volumen crece significativamente.
