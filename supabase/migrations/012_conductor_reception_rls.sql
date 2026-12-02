-- Permitir al rol conductor ver solicitudes RECIBIDO y realizar la recepción (EN_PROCESO) y notificación de estado.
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

DROP POLICY IF EXISTS "auditoria_insert" ON auditoria;
CREATE POLICY "auditoria_insert" ON auditoria
  FOR INSERT WITH CHECK (usuario_id = auth.uid());
