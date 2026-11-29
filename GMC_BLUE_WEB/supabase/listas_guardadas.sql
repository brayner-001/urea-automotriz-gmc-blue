-- GMC BLUE · Listas de productos guardadas por decisión explícita del cliente
-- Aplicar una sola vez en Supabase SQL Editor. No altera orders/order_items/products.

BEGIN;


CREATE TABLE IF NOT EXISTS public.saved_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);


CREATE TABLE IF NOT EXISTS public.saved_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.saved_lists(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  sku text,
  product_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 9999),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (list_id, product_id)
);


CREATE INDEX IF NOT EXISTS saved_lists_user_updated_idx
  ON public.saved_lists (user_id, updated_at DESC);

CREATE OR REPLACE FUNCTION public.gmc_saved_lists_touch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS gmc_saved_lists_touch ON public.saved_lists;
CREATE TRIGGER gmc_saved_lists_touch
  BEFORE UPDATE ON public.saved_lists
  FOR EACH ROW EXECUTE FUNCTION public.gmc_saved_lists_touch();
CREATE INDEX IF NOT EXISTS saved_list_items_list_idx
  ON public.saved_list_items (list_id);


ALTER TABLE public.saved_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_list_items ENABLE ROW LEVEL SECURITY;


DROP POLICY IF EXISTS saved_lists_select_own ON public.saved_lists;
CREATE POLICY saved_lists_select_own ON public.saved_lists
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS saved_lists_update_own ON public.saved_lists;
CREATE POLICY saved_lists_update_own ON public.saved_lists
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS saved_lists_delete_own ON public.saved_lists;
CREATE POLICY saved_lists_delete_own ON public.saved_lists
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS saved_list_items_select_own ON public.saved_list_items;
CREATE POLICY saved_list_items_select_own ON public.saved_list_items
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.saved_lists l
           WHERE l.id = saved_list_items.list_id
             AND l.user_id = (SELECT auth.uid()))
  );

-- Solo la RPC crea listas e inserta sus líneas, de forma atómica.
REVOKE ALL ON public.saved_lists FROM anon;
REVOKE ALL ON public.saved_list_items FROM anon;
GRANT SELECT, DELETE ON public.saved_lists TO authenticated;
GRANT UPDATE (name) ON public.saved_lists TO authenticated;
GRANT SELECT ON public.saved_list_items TO authenticated;


CREATE OR REPLACE FUNCTION public.gmc_save_list(p_name text, p_items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_list_id uuid;
  v_item record;
  v_count integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para guardar una lista.' USING ERRCODE = '28000';
  END IF;
  IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'El nombre de la lista debe tener entre 1 y 80 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'La lista no tiene un formato válido.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La lista no tiene productos.' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Una lista puede contener hasta 50 productos.' USING ERRCODE = '22023';
  END IF;

  -- Verifica UUID, cantidad y estado actual; no confía en nombre/precio enviados por browser.
  FOR v_item IN
    SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer)
  LOOP
    v_count := v_count + 1;
    IF v_item.product_id IS NULL OR v_item.quantity IS NULL OR v_item.quantity NOT BETWEEN 1 AND 9999 THEN
      RAISE EXCEPTION 'Producto o cantidad inválida en la lista.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = v_item.product_id AND p.active = true) THEN
      RAISE EXCEPTION 'Un producto de la lista ya no está disponible.' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'La lista no tiene productos.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer)
    GROUP BY x.product_id
    HAVING sum(x.quantity) > 9999
  ) THEN
    RAISE EXCEPTION 'La cantidad acumulada de un producto supera 9999.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.saved_lists(user_id, name)
  VALUES (v_user_id, btrim(p_name))
  RETURNING id INTO v_list_id;

  INSERT INTO public.saved_list_items(list_id, product_id, sku, product_name, quantity)
  SELECT v_list_id, p.id, p.sku, p.name, sum(x.quantity)::integer
  FROM jsonb_to_recordset(p_items) AS x(product_id uuid, quantity integer)
  JOIN public.products p ON p.id = x.product_id AND p.active = true
  GROUP BY p.id, p.sku, p.name;

  RETURN v_list_id;
END;
$$;


REVOKE ALL ON FUNCTION public.gmc_save_list(text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gmc_save_list(text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.gmc_save_list(text, jsonb) TO authenticated;


COMMIT;
