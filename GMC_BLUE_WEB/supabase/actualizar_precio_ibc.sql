-- GMC BLUE | Actualizar precio del Contenedor IBC 1,000 L
-- EJECUCIÓN MANUAL: revisar primero que el UUID y SKU correspondan al IBC.
-- Esta instrucción NO fue ejecutada desde ChatGPT.
-- UUID de referencia previamente identificado:
-- f9e57a6c-ce47-4f7d-ac3f-4fd8e65e68eb

-- 1) Verificar fila antes de actualizar:
SELECT id, name, sku, price, active
FROM public.products
WHERE id = 'f9e57a6c-ce47-4f7d-ac3f-4fd8e65e68eb'::uuid
  AND sku = '1000L-IBC';

-- 2) Si la consulta anterior muestra el IBC correcto, ejecutar este UPDATE:
UPDATE public.products
SET price = 1600
WHERE id = 'f9e57a6c-ce47-4f7d-ac3f-4fd8e65e68eb'::uuid
  AND sku = '1000L-IBC'
  AND active = TRUE
  AND price = 0
RETURNING id, name, sku, price, active;

-- 3) Verificación posterior:
SELECT id, name, sku, price, active
FROM public.products
WHERE sku = '1000L-IBC';
