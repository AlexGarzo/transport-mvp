-- Agregar la sede Laboratorio y asignarle las dependencias estándar.
INSERT INTO sedes (id, nombre, activa) VALUES
  ('a1000000-0000-0000-0000-00000000000e', 'Laboratorio', true)
ON CONFLICT (id) DO UPDATE
SET nombre = EXCLUDED.nombre,
    activa = EXCLUDED.activa;

INSERT INTO dependencias (nombre, sede_id, activa)
SELECT
  deps.nombre,
  'a1000000-0000-0000-0000-00000000000e'::uuid,
  true
FROM (
  VALUES
    ('Farmacia'),
    ('Financiera'),
    ('Gerencia General'),
    ('Laboratorio Clínico'),
    ('Mantenimiento'),
    ('Recursos Humanos'),
    ('Sistemas / TI'),
    ('Vacunación')
) AS deps(nombre)
WHERE NOT EXISTS (
  SELECT 1
  FROM dependencias AS existente
  WHERE existente.sede_id = 'a1000000-0000-0000-0000-00000000000e'::uuid
    AND existente.nombre = deps.nombre
);
