-- GMC BLUE - Reparacion controlada de catalogo, historial y RPC de pedidos
-- Ejecutar UNA VEZ en Supabase SQL Editor (proyecto de GMC BLUE).
-- No elimina tablas, productos, UUID ni politicas RLS.
-- Requiere revisar el SQL antes de ejecutarlo.

BEGIN;

-- A) Lectura publica del catalogo: RLS products_read solo expone active=true.
GRANT SELECT ON TABLE public.products TO anon, authenticated;


-- B) Lectura del historial solo para usuarios autenticados; las politicas RLS
-- orders_read e items_read existentes siguen filtrando por propietario/admin.
GRANT SELECT ON TABLE public.orders, public.order_items TO authenticated;


-- C) RPC: valida sesion, productos activos, cantidades y calcula precios desde DB.
-- SECURITY DEFINER evita depender de grants de SELECT/INSERT del visitante.
-- La funcion pertenece a postgres (propietario confirmado en diagnostico).
CREATE OR REPLACE FUNCTION public.gmc_create_order(
  p_items jsonb,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_item record;
  v_product record;
  v_total numeric(12,2) := 0;
  v_count integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para registrar un pedido.' USING ERRCODE = '28000';
  END IF;

  IF pg_catalog.jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'El carrito no tiene un formato válido.' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'El pedido supera el máximo de 50 líneas.' USING ERRCODE = '22023';
  END IF;

  -- Primera pasada: valida UUID/cantidad, bloquea producto activo y calcula
  -- total con el precio real almacenado. FOR SHARE evita cambios concurrentes.
  FOR v_item IN
    SELECT * FROM pg_catalog.jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer)
  LOOP
    v_count := v_count + 1;
    IF v_item.product_id IS NULL OR v_item.quantity IS NULL
       OR v_item.quantity < 1 OR v_item.quantity > 9999 THEN
      RAISE EXCEPTION 'Producto o cantidad no válida.' USING ERRCODE = '22023';
    END IF;

    SELECT id, name, price INTO v_product
    FROM public.products
    WHERE id = v_item.product_id AND active = true
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Uno de los productos ya no está disponible.' USING ERRCODE = '22023';
    END IF;
    IF v_product.price IS NULL OR v_product.price < 0 THEN
      RAISE EXCEPTION 'El producto tiene un precio inválido.' USING ERRCODE = '22023';
    END IF;
    v_total := v_total + (v_product.price * v_item.quantity);
  END LOOP;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.orders (user_id, status, total, notes)
  VALUES (v_user_id, 'pending', v_total, NULLIF(left(coalesce(p_notes, ''), 2000), ''))
  RETURNING id INTO v_order_id;


  -- Segunda pasada: guarda nombre y precio unitario como fotografia del pedido.
  -- Los registros ya quedaron bloqueados FOR SHARE en la primera pasada.
  FOR v_item IN
    SELECT * FROM pg_catalog.jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer)
  LOOP
    SELECT id, name, price INTO v_product
    FROM public.products
    WHERE id = v_item.product_id AND active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Un producto dejó de estar disponible.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.order_items (order_id, product_id, product_name, quantity, unit_price)
    VALUES (v_order_id, v_product.id, v_product.name, v_item.quantity, v_product.price);
  END LOOP;


  RETURN v_order_id;
END;
$$;


-- D) Solo authenticated puede invocar la RPC. No habilita acceso anon.
REVOKE ALL ON FUNCTION public.gmc_create_order(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gmc_create_order(jsonb, text) TO authenticated;

COMMIT;
