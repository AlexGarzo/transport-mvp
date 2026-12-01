import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/shared/components/ProtectedRoute'
import { RouteErrorBoundary } from '@/shared/components/RouteErrorBoundary'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { NewRequestPage, RequestsPage } from '@/modules/requests/pages/RequestsPage'
import { CoordinationPage } from '@/modules/coordination/pages/CoordinationPage'
import { DriverPage } from '@/modules/driver/pages/DriverPage'

export const router = createBrowserRouter([
  // Ruta raíz → redirige al formulario de solicitudes
  {
    path: '/',
    element: <Navigate to="/solicitudes" replace />,
    errorElement: <RouteErrorBoundary />,
  },

  // Página de login (pública)
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorBoundary />,
  },

  // Módulo 1 — Solicitante (Todos los roles institucionales pueden crear y consultar solicitudes)
  {
    path: '/solicitudes',
    element: <ProtectedRoute roles={['solicitante', 'admin', 'coordinador', 'conductor']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <RequestsPage /> },
    ],
  },

  {
    path: '/nueva-solicitud',
    element: <ProtectedRoute roles={['solicitante', 'admin', 'coordinador', 'conductor']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <NewRequestPage /> },
    ],
  },

  // Módulo 2 — Coordinación / Admin
  {
    path: '/coordinacion',
    element: <ProtectedRoute roles={['admin', 'coordinador']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <CoordinationPage /> },
    ],
  },

  // Módulo 3 — Conductor
  {
    path: '/conductor',
    element: <ProtectedRoute roles={['conductor', 'admin']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <DriverPage /> },
    ],
  },

  // 404
  {
    path: '*',
    element: (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-6xl font-bold text-gray-200">404</h1>
          <p className="text-gray-500 mt-2">Página no encontrada</p>
          <a href="/" className="mt-4 inline-block text-blue-600 hover:underline">Ir al inicio</a>
        </div>
      </div>
    ),
  },
])
