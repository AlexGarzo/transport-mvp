import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/shared/components/ProtectedRoute'
import { RouteErrorBoundary } from '@/shared/components/RouteErrorBoundary'
import { Truck } from 'lucide-react'

const LoginPage = lazy(() => import('@/modules/auth/pages/LoginPage').then(m => ({ default: m.LoginPage })))
const RequestsPage = lazy(() => import('@/modules/requests/pages/RequestsPage').then(m => ({ default: m.RequestsPage })))
const NewRequestPage = lazy(() => import('@/modules/requests/pages/RequestsPage').then(m => ({ default: m.NewRequestPage })))
const CoordinationPage = lazy(() => import('@/modules/coordination/pages/CoordinationPage').then(m => ({ default: m.CoordinationPage })))
const DriverPage = lazy(() => import('@/modules/driver/pages/DriverPage').then(m => ({ default: m.DriverPage })))

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center space-y-3">
        <Truck className="w-10 h-10 text-blue-600 mx-auto animate-pulse" />
        <p className="text-sm text-gray-500">Cargando módulo...</p>
      </div>
    </div>
  )
}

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
    element: <Suspense fallback={<PageLoader />}><LoginPage /></Suspense>,
    errorElement: <RouteErrorBoundary />,
  },

  // Módulo 1 — Solicitante (Todos los roles institucionales pueden crear y consultar solicitudes)
  {
    path: '/solicitudes',
    element: <ProtectedRoute roles={['solicitante', 'admin', 'coordinador', 'conductor']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><RequestsPage /></Suspense> },
    ],
  },

  {
    path: '/nueva-solicitud',
    element: <ProtectedRoute roles={['solicitante', 'admin', 'coordinador', 'conductor']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><NewRequestPage /></Suspense> },
    ],
  },

  // Módulo 2 — Coordinación / Admin
  {
    path: '/coordinacion',
    element: <ProtectedRoute roles={['admin', 'coordinador']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><CoordinationPage /></Suspense> },
    ],
  },

  // Módulo 3 — Conductor
  {
    path: '/conductor',
    element: <ProtectedRoute roles={['conductor', 'admin']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><DriverPage /></Suspense> },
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
