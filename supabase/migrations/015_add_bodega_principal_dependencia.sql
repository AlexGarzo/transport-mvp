-- ============================================================================
-- MIGRACIÓN 015 — Incluir "Bodega Principal" como sede de origen y dependencia
-- Ejecutar en Supabase -> SQL Editor -> New query
-- ============================================================================

INSERT INTO public.sedes (id, nombre, activa)
SELECT
  'a1000000-0000-0000-0000-00000000000f'::uuid,
  'Bodega Principal',
  true
WHERE NOT EXISTS (
  SELECT 1
  FROM public.sedes
  WHERE id = 'a1000000-0000-0000-0000-00000000000f'::uuid
     OR LOWER(TRIM(nombre)) = 'bodega principal'
);

UPDATE public.sedes
SET activa = true
WHERE id = 'a1000000-0000-0000-0000-00000000000f'::uuid
   OR LOWER(TRIM(nombre)) = 'bodega principal';

INSERT INTO public.dependencias (nombre, sede_id, activa)
SELECT
  deps.nombre,
  sedes.id,
  true
FROM public.sedes
CROSS JOIN (
  VALUES
    ('Bodega Principal'),
    ('Farmacia'),
    ('Financiera'),
    ('Gerencia General'),
    ('Laboratorio Clínico'),
    ('Mantenimiento'),
    ('Recursos Humanos'),
    ('Sistemas / TI'),
    ('Vacunación')
) AS deps(nombre)
WHERE sedes.activa = true
  AND NOT EXISTS (
    SELECT 1
    FROM public.dependencias AS existente
    WHERE existente.sede_id = sedes.id
      AND LOWER(TRIM(existente.nombre)) = LOWER(TRIM(deps.nombre))
  );
