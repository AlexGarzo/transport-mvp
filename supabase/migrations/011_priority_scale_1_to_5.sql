-- Ajustar la escala de prioridad de 1..10 a 1..5 en solicitudes existentes.
BEGIN;

UPDATE solicitudes
SET
  prioridad_sugerida = CASE
    WHEN prioridad_sugerida IS NOT NULL THEN LEAST(5, GREATEST(1, prioridad_sugerida))
    ELSE NULL
  END,
  prioridad_manual = CASE
    WHEN prioridad_manual IS NOT NULL THEN LEAST(5, GREATEST(1, prioridad_manual))
    ELSE NULL
  END;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.solicitudes'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%prioridad_sugerida%'
        OR pg_get_constraintdef(oid) ILIKE '%prioridad_manual%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.solicitudes DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.solicitudes
  ADD CONSTRAINT solicitudes_prioridad_sugerida_check CHECK (prioridad_sugerida BETWEEN 1 AND 5),
  ADD CONSTRAINT solicitudes_prioridad_manual_check CHECK (prioridad_manual BETWEEN 1 AND 5);

COMMIT;
