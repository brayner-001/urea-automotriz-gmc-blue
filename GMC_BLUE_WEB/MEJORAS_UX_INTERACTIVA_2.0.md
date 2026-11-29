# GMC BLUE — Experiencia interactiva 2.0

## Objetivo
Mejorar la experiencia de las acciones de Mi cuenta (pedidos y listas guardadas) sin reconstruir la web ni alterar el esquema comercial existente.

## Mejoras implementadas
- Diálogo visual propio de GMC BLUE para confirmar cancelación de pedidos, ocultación del historial y eliminación de listas.
- Diálogo de entrada propio para guardar y renombrar listas; conserva la sugerencia secuencial `Lista 1`, `Lista 2`, etc.
- Sustitución de `prompt()`, `confirm()` y `alert()` dentro del flujo de autenticación, pedidos y listas por diálogos y mensajes integrados.
- Botones de acciones con iconos, jerarquía visual y estados diferenciados (WhatsApp, detalle, carga al carrito y acciones destructivas).
- Estados de pedido con tratamiento visual por estado.
- Detalles de pedido con animación discreta y soporte para `prefers-reduced-motion`.
- Tarjetas de pedidos y listas con mejor espaciado, contraste, hover y controles más cómodos en móvil.
- Se elimina el scroll interno limitado del historial de pedidos para que el desplazamiento principal sea el del modal de cuenta.

## Seguridad y comportamiento preservados
- «Quitar del historial» continúa ocultando el pedido para el cliente mediante `customer_hidden_orders`; no borra `orders` ni `order_items`.
- Cancelación solo se ofrece para pedidos `pending` y sigue usando la RPC `gmc_cancel_order`.
- Las listas continúan siendo independientes de los pedidos. Guardar una lista no crea un pedido ni vacía el carrito.
- No se ejecutó SQL ni se modificó Supabase.

## Verificación realizada
- `node --check auth.js`: correcto.
- `node --check script.js`: correcto.
- `node --check catalog.js`: correcto.
- Búsqueda estática en `auth.js`: ya no quedan llamadas a `prompt()`, `confirm()` ni `alert()` en los flujos de cuenta, pedidos y listas.

## Pendiente de prueba real
- Probar los diálogos en navegador de escritorio y móvil.
- Probar cancelar un pedido pendiente con la RPC instalada.
- Probar ocultar un pedido con la migración `supabase/ocultar_pedidos_historial.sql` instalada.
- Probar guardar, renombrar, cargar y eliminar listas con Supabase conectado.
- Confirmar el foco de teclado y navegación con lector de pantalla en distintos navegadores.

Esta entrega es una mejora localizada de UX/UI sobre la versión recibida. No representa una certificación completa de seguridad, accesibilidad o rendimiento.
