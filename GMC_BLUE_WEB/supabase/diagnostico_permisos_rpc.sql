-- GMC BLUE | Diagnóstico de permisos de catálogo/RPC (solo lectura)
-- No cambia tablas, políticas, funciones, roles ni grants.

-- 1) Definición real de is_admin() y gmc_create_order (si existen)
SELECT p.oid::regprocedure AS function_signature,
       pg_get_functiondef(p.oid) AS function_definition,
       p.prosecdef AS security_definer,
       p.proconfig AS function_settings
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_admin', 'gmc_create_order')
ORDER BY p.proname, p.oid::regprocedure::text;

-- 2) EXECUTE grants actuales de las funciones involucradas
SELECT routine_schema, routine_name, specific_name,
       grantee, privilege_type, is_grantable
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name IN ('is_admin', 'gmc_create_order')
ORDER BY routine_name, grantee;

-- 3) RLS y políticas de products, orders y order_items
SELECT schemaname, tablename, policyname, permissive, roles,
       cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('products', 'orders', 'order_items')
ORDER BY tablename, policyname;

-- 4) Grants de tabla para las tres tablas
SELECT table_schema, table_name, grantee, privilege_type, is_grantable
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND table_name IN ('products', 'orders', 'order_items')
ORDER BY table_name, grantee, privilege_type;
