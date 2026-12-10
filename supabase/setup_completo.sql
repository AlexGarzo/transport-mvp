-- ============================================================================
-- SETUP COMPLETO — Sistema de Transporte Corporativo (transport-mvp)
-- Ejecutar UNA SOLA VEZ en Supabase -> SQL Editor -> New query
-- Consolidado e idempotente (reemplaza correr 001..009 por separado)
-- ============================================================================

-- 1. Tablas maestras
CREATE TABLE IF NOT EXISTS sedes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  activa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dependencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  sede_id UUID NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
  activa BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS vehiculos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placa TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL CHECK (tipo IN ('camion', 'van', 'moto', 'sedan', 'pickup')),
  disponible BOOLEAN DEFAULT true
);

-- 2. Tipos ENUM
DO $$ BEGIN
  CREATE TYPE estado_solicitud AS ENUM (
    'RECIBIDO', 'EN_PROCESO', 'EN_CAMINO', 'COMPLETADO', 'CANCELADO'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE tipo_solicitud AS ENUM (
    'TRANSPORTE_GENERAL',
    'MOVILIZACION_PERSONAL',
    'CARGA_BIOLOGICA',
    'DEVOLUCION_ACTIVOS'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 3. Tabla principal de solicitudes
CREATE TABLE IF NOT EXISTS solicitudes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Datos del solicitante
  solicitante_id UUID NOT NULL REFERENCES auth.users(id),
  solicitante_nombre TEXT NOT NULL,
  solicitante_cargo TEXT NOT NULL,
  solicitante_email TEXT NOT NULL,
  sede_id UUID NOT NULL REFERENCES sedes(id),
  dependencia_id UUID NOT NULL REFERENCES dependencias(id),

  -- Datos del servicio
  tipo tipo_solicitud NOT NULL,
  insumos TEXT,
  origen TEXT NOT NULL,
  destino TEXT NOT NULL,
  fecha_gestion DATE NOT NULL,
  observaciones_solicitante TEXT,

  -- Módulo condicional: Pasajeros (MOVILIZACION_PERSONAL)
  pasajero_nombre TEXT,
  pasajero_celular TEXT,
  pasajero_motivo TEXT,
  pasajero_centro_costos TEXT,

  -- Módulo condicional: Cadena de frío (CARGA_BIOLOGICA)
  hora_en_sede TIME,
  hora_en_cava TIME,

  -- Módulo condicional: Colaborador retirado (DEVOLUCION_ACTIVOS)
  retirado_nombre TEXT,
  retirado_area TEXT,
  retirado_cargo TEXT,

  -- Gestión Logística
  vehiculo_id UUID REFERENCES vehiculos(id),
  conductor_id UUID REFERENCES auth.users(id),
  estado estado_solicitud DEFAULT 'RECIBIDO',
  prioridad_sugerida INT CHECK (prioridad_sugerida BETWEEN 1 AND 5),
  prioridad_manual INT CHECK (prioridad_manual BETWEEN 1 AND 5),
  notas_logistica TEXT,

  -- Auditoría
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Adjuntos y bitácora de auditoría
CREATE TABLE IF NOT EXISTS adjuntos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id UUID NOT NULL REFERENCES solicitudes(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('imagen', 'acta')),
  subido_por UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auditoria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id UUID NOT NULL REFERENCES solicitudes(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES auth.users(id),
  estado_anterior estado_solicitud,
  estado_nuevo estado_solicitud NOT NULL,
  nota TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Trigger updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS solicitudes_updated_at ON solicitudes;
CREATE TRIGGER solicitudes_updated_at
  BEFORE UPDATE ON solicitudes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 6. Permisos base (GRANT) y Row Level Security (RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.sedes TO anon, authenticated;
GRANT SELECT ON TABLE public.dependencias TO anon, authenticated;
GRANT SELECT ON TABLE public.vehiculos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.solicitudes TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.adjuntos TO authenticated;
GRANT SELECT, INSERT ON TABLE public.auditoria TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE solicitudes ENABLE ROW LEVEL SECURITY;
ALTER TABLE adjuntos ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sedes_select" ON public.sedes;
CREATE POLICY "sedes_select" ON public.sedes
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "dependencias_select" ON public.dependencias;
CREATE POLICY "dependencias_select" ON public.dependencias
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "solicitante_select_sus" ON solicitudes;
CREATE POLICY "solicitante_select_sus" ON solicitudes
  FOR SELECT USING (solicitante_id = auth.uid());

DROP POLICY IF EXISTS "solicitante_insert" ON solicitudes;
CREATE POLICY "solicitante_insert" ON solicitudes
  FOR INSERT WITH CHECK (solicitante_id = auth.uid());

DROP POLICY IF EXISTS "admin_all" ON solicitudes;
CREATE POLICY "admin_all" ON solicitudes
  FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
  )
  WITH CHECK (
    (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
  );

DROP POLICY IF EXISTS "conductor_select" ON solicitudes;
CREATE POLICY "conductor_select" ON solicitudes
  FOR SELECT USING (
    conductor_id = auth.uid()
    OR (
      (auth.jwt() -> 'user_metadata' ->> 'role') = 'conductor'
      AND estado IN ('RECIBIDO', 'EN_PROCESO', 'EN_CAMINO', 'COMPLETADO')
    )
    OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
  );

DROP POLICY IF EXISTS "conductor_update" ON solicitudes;
CREATE POLICY "conductor_update" ON solicitudes
  FOR UPDATE USING (
    conductor_id = auth.uid()
    OR (
      (auth.jwt() -> 'user_metadata' ->> 'role') = 'conductor'
      AND estado IN ('RECIBIDO', 'EN_PROCESO', 'EN_CAMINO')
    )
    OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
  )
  WITH CHECK (
    estado IN ('RECIBIDO', 'EN_PROCESO', 'EN_CAMINO', 'COMPLETADO', 'CANCELADO')
  );

DROP POLICY IF EXISTS "adjuntos_select" ON adjuntos;
CREATE POLICY "adjuntos_select" ON adjuntos
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM solicitudes s
      WHERE s.id = adjuntos.solicitud_id
      AND (
        s.solicitante_id = auth.uid()
        OR s.conductor_id = auth.uid()
        OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
      )
    )
  );

DROP POLICY IF EXISTS "adjuntos_insert" ON adjuntos;
CREATE POLICY "adjuntos_insert" ON adjuntos
  FOR INSERT WITH CHECK (subido_por = auth.uid());

DROP POLICY IF EXISTS "auditoria_select" ON auditoria;
CREATE POLICY "auditoria_select" ON auditoria
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM solicitudes s
      WHERE s.id = auditoria.solicitud_id
      AND (
        s.solicitante_id = auth.uid()
        OR s.conductor_id = auth.uid()
        OR (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
      )
    )
  );

DROP POLICY IF EXISTS "auditoria_insert" ON auditoria;
CREATE POLICY "auditoria_insert" ON auditoria
  FOR INSERT WITH CHECK (usuario_id = auth.uid());

-- 7. Datos semilla (14 sedes, 9 dependencias por sede, 5 vehículos)
INSERT INTO sedes (id, nombre, activa) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Administrativa', true),
  ('a1000000-0000-0000-0000-000000000002', 'Centro', true),
  ('a1000000-0000-0000-0000-000000000004', 'Norte', true),
  ('a1000000-0000-0000-0000-000000000005', 'Argentina Tb', true),
  ('a1000000-0000-0000-0000-000000000006', 'Av. Oriental', true),
  ('a1000000-0000-0000-0000-000000000007', 'Av. Oriental Barbacoas', true),
  ('a1000000-0000-0000-0000-000000000008', 'Calasanz', true),
  ('a1000000-0000-0000-0000-000000000009', 'C. Especialistas', true),
  ('a1000000-0000-0000-0000-00000000000a', 'Norte Alterna', true),
  ('a1000000-0000-0000-0000-00000000000b', 'Suramericana', true),
  ('a1000000-0000-0000-0000-00000000000c', 'Spazio', true),
  ('a1000000-0000-0000-0000-00000000000d', 'Otra', true),
  ('a1000000-0000-0000-0000-00000000000e', 'Laboratorio', true),
  ('a1000000-0000-0000-0000-00000000000f', 'Bodega Principal', true)
ON CONFLICT (id) DO UPDATE
SET nombre = EXCLUDED.nombre,
    activa = EXCLUDED.activa;

INSERT INTO dependencias (nombre, sede_id, activa)
SELECT
  deps.nombre,
  sedes.id,
  true
FROM sedes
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
    FROM dependencias AS existente
    WHERE existente.sede_id = sedes.id
      AND existente.nombre = deps.nombre
  );

INSERT INTO vehiculos (placa, tipo, disponible) VALUES
  ('ABC-123', 'van',    true),
  ('DEF-456', 'camion', true),
  ('GHI-789', 'sedan',  true),
  ('JKL-012', 'moto',   true),
  ('MNO-345', 'pickup', true)
ON CONFLICT (placa) DO NOTHING;

-- 8. Storage bucket y políticas para adjuntos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'adjuntos-solicitudes',
  'adjuntos-solicitudes',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "upload_adjunto_solicitante" ON storage.objects;
CREATE POLICY "upload_adjunto_solicitante"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'adjuntos-solicitudes' AND
  auth.uid() IS NOT NULL
);

DROP POLICY IF EXISTS "view_adjunto" ON storage.objects;
CREATE POLICY "view_adjunto"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'adjuntos-solicitudes' AND
  auth.uid() IS NOT NULL
);

DROP POLICY IF EXISTS "delete_adjunto_admin" ON storage.objects;
CREATE POLICY "delete_adjunto_admin"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'adjuntos-solicitudes' AND
  (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'coordinador')
);

-- 9. Habilitar Realtime en solicitudes
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE solicitudes;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- OPCIONAL (ejecutar después de crear tu usuario):
-- Si quieres que tu correo personal tenga acceso total (Solicitudes + Coordinación + Operador),
-- reemplaza tu_correo@gmail.com y ejecuta:
--
-- UPDATE auth.users
-- SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- WHERE email = 'tu_correo@gmail.com';
-- ============================================================================
