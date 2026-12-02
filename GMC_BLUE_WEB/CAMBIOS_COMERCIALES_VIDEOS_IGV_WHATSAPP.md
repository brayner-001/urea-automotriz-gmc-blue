# GMC BLUE — Mejoras comerciales: videos, pagos, IGV y WhatsApp

## Cambios aplicados sobre el ZIP recibido

1. **Videos existentes**
   - Se conservaron los cuatro archivos MP4 y los controles nativos del navegador.
   - Se añadieron botones superpuestos para retroceder 10 segundos y adelantar 10 segundos.
   - Se conserva la regla de reproducir un solo video a la vez.

2. **Métodos de pago en el pie de página**
   - Se añadió una sección visual para Yape, Plin y transferencia bancaria.
   - Se aclara que el cliente debe coordinar el pago después de confirmar disponibilidad y entrega.
   - No se incorporó procesamiento de pagos ni se simula que exista una pasarela.

3. **Desglose de IGV incluido**
   - Se utiliza una tasa de 18% para desglosar los precios que ya incluyen IGV.
   - Se muestra subtotal sin IGV, IGV incluido y total con IGV en el carrito.
   - Se añadió el desglose a los pedidos y listas guardadas del área de clientes.
   - Las cotizaciones por WhatsApp incluyen el desglose cuando el producto tiene precio.
   - Los precios originales no se incrementan; no se suma IGV dos veces.
   - No se modificaron los importes persistidos en Supabase ni las RPC.

4. **WhatsApp comercial centralizado**
   - Se configuró el número proporcionado: +57 315 9056227.
   - En formato `wa.me`: `573159056227`.
   - El botón flotante, las cotizaciones, pedidos y acciones de contacto reutilizan `openWhatsApp`.
   - El pie de página también ofrece un enlace directo al mismo número.

## Archivos modificados

- `index.html`
- `styles.css`
- `script.js`
- `catalog.js`
- `auth.js`

## Backend y datos

No se modificaron archivos SQL, tablas, triggers, políticas RLS, funciones RPC ni configuración de Supabase.

## Verificaciones realizadas

- `node --check` correcto para `script.js`, `auth.js` y `catalog.js`.
- Verificación estática de los controles de adelantar/retroceder.
- Verificación estática del número WhatsApp y los tres métodos de pago.
- Verificación de los elementos de desglose del IGV.
- No se ha realizado una prueba de navegador con sesión real ni una transacción real de pago.

## Supuestos comerciales que deben confirmarse antes de publicar

- Se aplicó 18% como tasa de IGV porque así se confirmó para GMC BLUE.
- Los precios existentes se trataron como precios finales con IGV incluido.
- El número de WhatsApp se configuró exactamente como fue proporcionado (+57), aunque la página y los importes estén presentados en contexto peruano.
- Los métodos de pago se muestran como medios disponibles para coordinación; no se publicaron datos bancarios, QR ni instrucciones de pago.
