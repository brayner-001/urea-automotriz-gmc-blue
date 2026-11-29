-- GMC BLUE · Ocultar pedidos del historial visible del cliente
-- No elimina orders ni order_items: conserva la trazabilidad administrativa.
-- Ejecutar una vez en Supabase SQL Editor. Migración no destructiva.

BEGIN;

CREATE TABLE IF NOT EXISTS public.customer_hidden_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT customer_hidden_orders_user_order_unique UNIQUE (user_id, order_id)
);

CREATE INDEX IF NOT EXISTS customer_hidden_orders_user_idx
  ON public.customer_hidden_orders (user_id, hidden_at DESC);

ALTER TABLE public.customer_hidden_orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'customer_hidden_orders'
      AND policyname = 'customer_hidden_orders_select_own'
  ) THEN
    CREATE POLICY customer_hidden_orders_select_own
      ON public.customer_hidden_orders
      FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'customer_hidden_orders'
      AND policyname = 'customer_hidden_orders_insert_own'
  ) THEN
    CREATE POLICY customer_hidden_orders_insert_own
      ON public.customer_hidden_orders
      FOR INSERT TO authenticated
      WITH CHECK (
        user_id = (SELECT auth.uid())
        AND EXISTS (
          SELECT 1
          FROM public.orders o
          WHERE o.id = customer_hidden_orders.order_id
            AND o.user_id = (SELECT auth.uid())
        )
      );
  END IF;
END;
$$;

REVOKE ALL ON public.customer_hidden_orders FROM anon;
GRANT SELECT, INSERT ON public.customer_hidden_orders TO authenticated;

COMMIT;
