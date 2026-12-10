import { Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/shared/components/ProtectedRoute'
import { RouteErrorBoundary } from '@/shared/components/RouteErrorBoundary'
import { PageLoader } from '@/shared/components/PageLoader'
import {
  LoginPage,
  RequestsPage,
  NewRequestPage,
  CoordinationPage,
  DriverPage,
} from './lazyPages'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/solicitudes" replace />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/login',
    element: <Suspense fallback={<PageLoader />}><LoginPage /></Suspense>,
    errorElement: <RouteErrorBoundary />,
  },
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
  {
    path: '/coordinacion',
    element: <ProtectedRoute roles={['admin', 'coordinador']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><CoordinationPage /></Suspense> },
    ],
  },
  {
    path: '/conductor',
    element: <ProtectedRoute roles={['conductor', 'admin']} />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Suspense fallback={<PageLoader />}><DriverPage /></Suspense> },
    ],
  },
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
