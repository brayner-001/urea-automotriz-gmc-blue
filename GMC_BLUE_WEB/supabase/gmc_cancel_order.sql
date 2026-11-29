-- GMC BLUE · Cancelación segura de pedidos pendientes
-- Migración no destructiva. Conserva orders y order_items como historial.
-- Ejecutar en Supabase SQL Editor después de revisar el contenido.

CREATE OR REPLACE FUNCTION public.gmc_cancel_order(p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_cancelled_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para cancelar un pedido.'
      USING ERRCODE = '28000';
  END IF;

  UPDATE public.orders
     SET status = 'cancelled'
   WHERE id = p_order_id
     AND user_id = v_user_id
     AND status = 'pending'
  RETURNING id INTO v_cancelled_id;

  IF v_cancelled_id IS NULL THEN
    RAISE EXCEPTION 'El pedido no existe, no te pertenece o ya no está pendiente.'
      USING ERRCODE = '22023';
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.gmc_cancel_order(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gmc_cancel_order(uuid) TO authenticated;
