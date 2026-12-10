# Transporte Corporativo — Gestión y Despacho Logístico

Aplicación web y PWA para la gestión de requerimientos de transporte institucional, seguimiento operativo en tiempo real y emisión de actas de entrega en PDF.

## Módulos

- **Solicitudes (`/solicitudes`, `/nueva-solicitud`)**: registro de requerimientos (`Transporte General`, `Carga Biológica` y `Activos`) con cálculo automático de prioridad (`1` a `5`), adjuntos y descarga de acta.
- **Coordinación (`/coordinacion`)**: tablero de monitoreo en tiempo real con filtros por sede, estado y búsqueda de texto, métricas operativas y cancelación con registro de motivo.
- **Operador (`/conductor`)**: recepción de solicitudes, actualización de novedades, inicio de ruta y cierre con acta de entrega PDF, firma táctil/mouse y envío por correo mediante Edge Function.

## Tecnologías

- React 19, TypeScript, Vite y Tailwind CSS
- React Router, React Hook Form y Zod
- Supabase (Auth, PostgreSQL con RLS, Storage, Realtime y Edge Functions)
- jsPDF y `vite-plugin-pwa`

## Configuración local

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Configurar `.env.local` en la raíz del proyecto:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu_clave_publica_anon_o_publishable
   ```
3. Ejecutar en desarrollo:
   ```bash
   npm run dev
   ```

## Scripts disponibles

- `npm run dev` — inicia el servidor de desarrollo Vite
- `npm run build` — verifica tipos (`tsc -b`) y compila producción
- `npm run lint` — ejecuta `oxlint`
- `npm run test:run` — ejecuta las pruebas con Vitest

## Base de datos y Edge Function

- El esquema consolidado e idempotente está en `supabase/setup_completo.sql`, y las migraciones incrementales en `supabase/migrations/`.
- La función `supabase/functions/enviar-acta-entrega/index.ts` envía el acta PDF al solicitante mediante Resend (`RESEND_API_KEY` y opcionalmente `EMAIL_FROM` en Supabase Secrets).
