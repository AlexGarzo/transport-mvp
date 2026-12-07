-- ============================================================================
-- MIGRACIÓN 014 — Permisos de esquema y tablas (GRANT) para Supabase
-- Ejecutar en Supabase -> SQL Editor -> New query
-- Sin estos GRANT, PostgreSQL responde "permission denied for table solicitudes"
-- antes incluso de evaluar las políticas RLS.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.solicitudes TO authenticated;
GRANT SELECT ON TABLE public.sedes TO anon, authenticated;
GRANT SELECT ON TABLE public.dependencias TO anon, authenticated;

DROP POLICY IF EXISTS "sedes_select" ON public.sedes;
CREATE POLICY "sedes_select" ON public.sedes
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "dependencias_select" ON public.dependencias;
CREATE POLICY "dependencias_select" ON public.dependencias
  FOR SELECT TO anon, authenticated USING (true);

DO $$
BEGIN
  IF to_regclass('public.vehiculos') IS NOT NULL THEN
    GRANT SELECT ON TABLE public.vehiculos TO authenticated;
  END IF;
  IF to_regclass('public.adjuntos') IS NOT NULL THEN
    GRANT SELECT, INSERT, DELETE ON TABLE public.adjuntos TO authenticated;
  END IF;
  IF to_regclass('public.auditoria') IS NOT NULL THEN
    GRANT SELECT, INSERT ON TABLE public.auditoria TO authenticated;
  END IF;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
