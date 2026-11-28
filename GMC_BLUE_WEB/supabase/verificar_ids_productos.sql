-- GMC BLUE | Verificación de UUID/SKU de los 4 productos (solo lectura)
SELECT id, name, sku, price, active
FROM public.products
WHERE sku IN ('20L-BIDON', '20L-CAJA', '208L-CILINDRO', '1000L-IBC')
ORDER BY sku;
