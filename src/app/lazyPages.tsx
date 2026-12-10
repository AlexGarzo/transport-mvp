import { lazy } from 'react'

export const LoginPage = lazy(() =>
  import('@/modules/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
)

export const RequestsPage = lazy(() =>
  import('@/modules/requests/pages/RequestsPage').then((m) => ({ default: m.RequestsPage }))
)

export const NewRequestPage = lazy(() =>
  import('@/modules/requests/pages/RequestsPage').then((m) => ({ default: m.NewRequestPage }))
)

export const CoordinationPage = lazy(() =>
  import('@/modules/coordination/pages/CoordinationPage').then((m) => ({ default: m.CoordinationPage }))
)

export const DriverPage = lazy(() =>
  import('@/modules/driver/pages/DriverPage').then((m) => ({ default: m.DriverPage }))
)
