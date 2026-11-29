GMC BLUE — Ajustes de Mi cuenta y sonido de interacción

CAMBIOS
1. «Quitar del historial» se renderiza únicamente para pedidos con status === 'cancelled'.
   Los pedidos pendientes, confirmados, en preparación y completados no muestran esa acción.
   Cancelar un pedido pendiente conserva su tarjeta; tras actualizar el historial, si el backend
   devuelve status 'cancelled', aparece la opción de quitarlo del historial.
2. El perfil del cliente ahora ocupa menos espacio: avatar pequeño a la izquierda y nombre,
   correo y rol en una sola columna compacta. Pedidos, listas y Cerrar sesión quedan debajo.
3. Con sesión iniciada, las pestañas Iniciar sesión / Crear cuenta se ocultan. Al cerrar sesión,
   vuelven a mostrarse. El botón Cerrar sesión permanece al final del resumen de cuenta.
4. El control flotante de sonido y sus estilos/código fueron retirados. El sonido de gota queda
   habilitado por defecto y se reproduce al interactuar con botones, enlaces, campos y tarjetas
   de producto. AudioContext se inicializa en el primer gesto del usuario para respetar políticas
   del navegador. El sonido es breve y de volumen reducido.

SEGURIDAD / BACKEND
- No se modificaron archivos SQL, políticas RLS, RPC, tablas, pedidos ni productos.
- El borrado del historial sigue usando la tabla auxiliar customer_hidden_orders existente.
- No se borra físicamente ningún pedido.

LIMPIEZA
- Se eliminaron referencias JS/HTML/CSS al antiguo sound-toggle.
- No se borraron otras funciones porque no se ha demostrado que sean código muerto.

PRUEBAS
- node --check: auth.js, script.js y catalog.js sin errores de sintaxis.
- Verificación estática: no quedan referencias soundToggle/sound-toggle en HTML o JS.
- Pendiente: prueba en navegador con sesión real y Supabase, y comprobación auditiva en Chrome,
  Safari y móviles.
