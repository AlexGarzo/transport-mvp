-- ============================================================================
-- MIGRACIÓN 015 — Agregar dependencia "Bodega Principal" a todas las sedes activas
-- Ejecutar en Supabase -> SQL Editor -> New query
-- ============================================================================

INSERT INTO public.dependencias (nombre, sede_id, activa)
SELECT
  'Bodega Principal',
  sedes.id,
  true
FROM public.sedes
WHERE sedes.activa = true
  AND NOT EXISTS (
    SELECT 1
    FROM public.dependencias AS existente
    WHERE existente.sede_id = sedes.id
      AND LOWER(TRIM(existente.nombre)) = 'bodega principal'
  );
