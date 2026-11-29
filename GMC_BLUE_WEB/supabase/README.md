# GMC BLUE — Supabase

## Arquitectura actualmente usada por el frontend

`catalog.js` en la versión entregada consulta `public.products` directamente mediante el cliente Supabase compartido inicializado en `auth.js`, con la clave publishable y sujeto a grants/RLS. La Edge Function `functions/catalog/index.ts` es una alternativa preparada localmente, pero **no es la ruta usada por este frontend y no se ha desplegado**.

El catálogo solo sustituye las tarjetas HTML cuando valida que los cuatro SKU esperados aparecen una sola vez y que todos los registros tienen UUID válido. Ante una carga parcial/inválida conserva el catálogo HTML estático y bloquea el registro autenticado de pedidos mientras no se sincronice.

## Diagnósticos seguros

- `verificar_ids_productos.sql`: consulta de solo lectura de los cuatro productos y sus UUID/SKU/precios/estado.
- `auditoria_catalogo.sql`: consulta de solo lectura sobre columnas, RLS, grants y roles de la tabla `products`.
- `diagnostico_rpc_producto.sql`: definición de la RPC y verificación del IBC.
- `diagnostico_permisos_rpc.sql`: consulta de solo lectura de `is_admin`, `gmc_create_order`, EXECUTE grants, políticas y grants de products/orders/order_items.

No se ejecutaron cambios en Supabase. Revisar los resultados antes de aplicar cualquier ajuste de permisos.



Esta Edge Function publica únicamente una lista limitada de productos activos. No expone la tabla mediante la Data API y no modifica las políticas RLS ni los grants existentes.

## Arquitectura

- Frontend: `catalog.js` solicita `GET /functions/v1/catalog`.
- Backend: `functions/catalog/index.ts` ejecuta una consulta SQL fija.
- Base de datos: conexión directa mediante `GMC_CATALOG_DATABASE_URL`.
- Credencial: debe pertenecer a un rol dedicado de solo lectura, no al usuario `postgres` ni a `service_role`.
- Respuesta: solo `id`, `name`, `sku`, `description`, `price`, `image_url` y `active`, filtrados por `active = TRUE`.

## Requisitos antes de desplegar

1. Revisar los grants efectivos actuales de `public.products` y las membresías de roles. No ejecutar cambios de permisos a ciegas.
2. Crear, mediante una migración aprobada, un rol dedicado sin privilegios heredados y con permiso de lectura limitado a las columnas que usa la función. No reutilizar una cuenta administrativa.
3. Obtener una cadena de conexión del pooler de Supabase compatible con Edge Functions y asociarla a ese rol restringido.
4. Configurar los secretos de la función desde Supabase, nunca dentro del repositorio:
   - `GMC_CATALOG_DATABASE_URL`: cadena de conexión del rol dedicado.
   - `GMC_CATALOG_ALLOWED_ORIGINS`: `https://urea-automotriz-gmc-blue.pages.dev` y el origen local exacto usado para pruebas, separados por coma.
5. Desplegar la función `catalog` y comprobar respuesta, CORS y que no devuelve productos inactivos.

## Despliegue (cuando se autorice)

Desde la raíz del proyecto, con Supabase CLI vinculado al proyecto existente:

```bash
supabase functions deploy catalog --project-ref agogxfbehbnfdoqgoocf
```

Configurar los secretos con el mecanismo seguro de Supabase CLI o Dashboard. No guardar el valor de `GMC_CATALOG_DATABASE_URL` en archivos versionados.

## Límites de seguridad

- Solo acepta `GET` y `OPTIONS`.
- No recibe nombres de tablas, columnas, filtros ni ordenamiento del navegador.
- Consulta fija, sin concatenación de SQL proporcionado por el usuario.
- Devuelve solo productos activos y un máximo de 100 filas.
- No expone errores SQL al cliente.
- CORS limita los navegadores a los orígenes configurados. CORS no sustituye autenticación ni limita clientes no navegador; la consulta restringida y el rol de base de datos son la barrera de privilegios.
- No usar una contraseña de `postgres`, `service_role` ni una clave secreta en el frontend.

La función está preparada localmente, pero no está desplegada ni conectada a producción. No se ha cambiado Supabase.


## Fase 2 · Pedidos reales

La reparación preparada en `REPARACION_PEDIDOS_CATALOGO.sql` y `gmc_create_order.sql` da SELECT a los roles de catálogo público (`anon`, `authenticated`) sujeto a la política RLS `products_read`; da SELECT de historial a `authenticated`, sujeto a las políticas RLS existentes; y cambia `gmc_create_order` a `SECURITY DEFINER` con `search_path` vacío. La RPC valida sesión, productos activos, cantidades y precios desde la BD, y solo se permite ejecutar a `authenticated`. No otorga INSERT/UPDATE/DELETE directos a visitantes ni elimina/modifica políticas RLS.

Para reparar los permisos de lectura y la RPC, ejecutar una sola vez `REPARACION_PEDIDOS_CATALOGO.sql` en SQL Editor, revisar resultados y no volver a ejecutarlo innecesariamente. El frontend solo permite registrar pedidos a usuarios autenticados. Visitantes mantienen el flujo actual de WhatsApp sin guardar un pedido. Tras el registro, WhatsApp recibe el UUID del pedido. El historial de Mi cuenta consulta `orders` y su relación `order_items`, sujeto a las políticas RLS actuales.


## Listas guardadas (opt-in del cliente)

`listas_guardadas.sql` crea las tablas `saved_lists` y `saved_list_items`, con RLS para que cada cliente solo lea/renombre/elimine sus propias listas. La creación de una lista se realiza mediante la RPC `gmc_save_list`, que valida autenticación, productos activos, UUID y cantidades. El frontend solo guarda una lista cuando el cliente pulsa **Guardar lista de productos** en el carrito; los pedidos no se convierten automáticamente en listas. La función no guarda precios, por lo que al cargar la lista se recuperan precios vigentes del catálogo.

Aplicar este archivo una sola vez en SQL Editor. No modifica `orders`, `order_items` ni `products`.

`consulta_pedidos_clientes.sql` es una consulta de solo lectura para el administrador que une `orders.user_id` con `auth.users.id` y muestra el correo del cliente. Ejecutarla solo desde el SQL Editor con rol administrativo; no publicar sus resultados en la web.


## Mejora · Gestión del historial de pedidos

El frontend ahora permite desplegar/ocultar el detalle de cada pedido, con cantidades y subtotales por línea. Los pedidos `pending` muestran la acción **Cancelar pedido**. La cancelación cambia el estado a `cancelled` y conserva el pedido y sus líneas como historial; no se ofrece borrado permanente.

Para habilitar la cancelación, revisar y ejecutar `gmc_cancel_order.sql` una vez en Supabase SQL Editor. La RPC valida `auth.uid()`, el propietario y que el pedido siga en estado `pending`; no concede permisos directos de UPDATE al navegador. Si la migración no se aplica, el historial y el detalle siguen funcionando, pero la cancelación mostrará un aviso.

En **Mis listas guardadas**, las tarjetas se enumeran por orden de visualización (1, 2, 3...). Al guardar una lista nueva, el nombre sugerido continúa la secuencia (`Lista 1`, `Lista 2`, etc.); el cliente puede editarlo antes de confirmar. El guardado sigue siendo explícito, no crea pedidos y no modifica ni vacía el carrito.

## Verificación local de esta entrega

- `auth.js`: validado con `node --check` (sin errores de sintaxis).
- La interfaz de detalle y cancelación se genera desde el historial existente.
- No se ejecutó SQL ni se modificó Supabase desde esta entrega.
- Pendiente en el entorno Supabase: aplicar `gmc_cancel_order.sql` y probar la cancelación real con una cuenta autenticada y un pedido `pending`.
