import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { router } from './app/router'
import { AuthProvider } from './modules/auth/context/AuthContext'

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
      {/* Notificaciones toast globales */}
      <Toaster
        position="top-right"
        richColors
        toastOptions={{
          duration: 4000,
          style: {
            fontSize: '17px',
          },
        }}
      />
    </AuthProvider>
  )
}
