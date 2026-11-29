# GMC BLUE — mejoras del historial y totales

## Cambios incluidos
- En cada pedido: ver/ocultar detalle, reenviar el resumen por WhatsApp y eliminarlo de la vista del historial del cliente.
- La opción «Eliminar del historial» oculta el pedido únicamente para ese cliente. No borra `orders` ni `order_items`; el registro se conserva para trazabilidad administrativa.
- En pedidos se muestra un total destacado.
- En listas guardadas se muestra un total referencial calculado con precios actuales de productos activos de Supabase. Los productos inactivos o inexistentes no se suman y se informan.
- Las listas se enumeran en orden de creación (1, 2, 3...) y mantienen el nombre editable.

## SQL requerido
Ejecutar una sola vez `supabase/ocultar_pedidos_historial.sql` en Supabase SQL Editor. Es una migración no destructiva: crea una tabla auxiliar con RLS y no modifica pedidos existentes.

La acción de reenviar por WhatsApp abre WhatsApp con un resumen del pedido para que el cliente lo envíe. No envía mensajes automáticamente.

## Verificación realizada localmente
- `node --check` para `auth.js`, `script.js` y `catalog.js`: sin errores de sintaxis.
- Verificación de que los IDs de la sección de pedidos y listas están presentes en `index.html`.
- Revisión estática de los delimitadores SQL del nuevo script.

## Pendiente de verificar
- Ejecutar la migración SQL en Supabase.
- Probar con una cuenta real: ocultar pedido, abrir WhatsApp, desplegar detalle y revisar totales con los precios vigentes.
- Comprobar el comportamiento en móvil y escritorio.

No se ejecutaron cambios en la base de datos de producción.
