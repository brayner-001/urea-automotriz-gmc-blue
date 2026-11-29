-- GMC BLUE · Consulta administrativa de pedidos con email de cliente.
-- Solo para ejecutar desde SQL Editor con rol administrativo. Es de solo lectura.
SELECT
  o.id AS pedido_id,
  o.user_id AS usuario_uuid,
  u.email AS correo_cliente,
  o.status AS estado,
  o.total AS total_referencial,
  o.created_at AS fecha,
  oi.product_name AS producto,
  oi.quantity AS cantidad,
  oi.unit_price AS precio_unitario
FROM public.orders o
LEFT JOIN auth.users u ON u.id = o.user_id
LEFT JOIN public.order_items oi ON oi.order_id = o.id
ORDER BY o.created_at DESC;
