-- Permitir registrar filas en la tabla adjuntos (actas de entrega y respaldos) por el usuario autenticado.
DROP POLICY IF EXISTS "adjuntos_insert" ON adjuntos;
CREATE POLICY "adjuntos_insert" ON adjuntos
  FOR INSERT WITH CHECK (subido_por = auth.uid());
